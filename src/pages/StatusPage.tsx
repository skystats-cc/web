import type { HypixelStatus } from '@skystats/api-client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { BANNER, overall, skystatsRows, type ComponentRow } from '../lib/selfStatus';
import { onStatusHost } from '../lib/links';
import { Segmented, StatusDot, type Tone } from '../ui';
import { componentTone, humanize } from '../lib/status';

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

const REFRESH_MS = 60_000;

interface LatencyBucket {
  t: string;
  avgMs: number | null;
  maxMs: number | null;
  samples: number;
  failed: number;
}
interface Latency {
  range: Range;
  bucketSeconds: number;
  buckets: LatencyBucket[];
  summary: { samples: number; avgMs: number | null; p95Ms: number | null; minMs: number | null; uptimePercent: number | null };
}
type Range = '1h' | '24h' | '7d';
const RANGES: { key: Range; label: string; hours: number }[] = [
  { key: '1h', label: '1 hour', hours: 1 },
  { key: '24h', label: '24 hours', hours: 24 },
  { key: '7d', label: '7 days', hours: 168 },
];
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Public API response time, probed by the server every minute and kept for 7 days */
function ResponseTime() {
  const [range, setRange] = useState<Range>(() => {
    try {
      const v = window.localStorage.getItem('ss:latency-range');
      return v === '1h' || v === '7d' ? v : '24h';
    } catch {
      return '24h';
    }
  });
  const [data, setData] = useState<Latency | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`/v1/api/latency?range=${range}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const d = (await res.json()) as Latency;
        if (alive) {
          setData(d);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    setData(null);
    void load();
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [range]);

  const pick = (r: Range) => {
    setRange(r);
    try {
      window.localStorage.setItem('ss:latency-range', r);
    } catch {
      /* this visit only */
    }
  };

  const W = 720;
  const H = 120;
  const spec = RANGES.find((r) => r.key === range)!;
  const end = Date.now();
  const start = end - spec.hours * 3_600_000;
  const pts = (data?.buckets ?? []).filter((b) => b.avgMs !== null).map((b) => ({ ...b, x: ((new Date(b.t).getTime() - start) / (end - start)) * W }));
  const top = Math.max(...pts.map((p) => p.maxMs ?? 0), 50) * 1.15;
  const y = (v: number) => H - (v / top) * H;
  // Break the line where the probe has a hole (an outage or a restart) instead of joining across it
  const gap = (data?.bucketSeconds ?? 60) * 1000 * 3;
  let line = '';
  pts.forEach((p, i) => {
    const prev = pts[i - 1];
    line += `${!prev || new Date(p.t).getTime() - new Date(prev.t).getTime() > gap ? 'M' : 'L'}${p.x.toFixed(1)},${y(p.avgMs!).toFixed(1)} `;
  });
  const fails = (data?.buckets ?? []).filter((b) => b.failed > 0).map((b) => ({ x: ((new Date(b.t).getTime() - start) / (end - start)) * W, failed: b.failed }));
  const sum = data?.summary;
  const h = hover !== null ? pts[hover] : null;

  return (
    <section className="sp-group sp-metric" aria-label="Public API response time">
      <h2>
        Public API response time
        <Segmented label="Time range" value={range} options={RANGES.map((r) => ({ key: r.key, label: r.label }))} onChange={pick} className="sp-range" />
      </h2>
      <div className="sp-metric-body">
        <dl className="sp-stats">
          <div><dt>Average</dt><dd>{sum?.avgMs != null ? `${sum.avgMs} ms` : '–'}</dd></div>
          <div><dt>Slowest 5%</dt><dd>{sum?.p95Ms != null ? `${sum.p95Ms} ms` : '–'}</dd></div>
          <div><dt>Fastest</dt><dd>{sum?.minMs != null ? `${sum.minMs} ms` : '–'}</dd></div>
          <div><dt>Uptime</dt><dd>{sum?.uptimePercent != null ? `${sum.uptimePercent}%` : '–'}</dd></div>
        </dl>
        {failed && !data ? (
          <p className="muted small">The response time history isn&rsquo;t available right now.</p>
        ) : data && pts.length === 0 ? (
          <p className="muted small">No checks recorded in this time range yet.</p>
        ) : (
          <div className="sp-chart" onPointerLeave={() => setHover(null)}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="sp-spark"
              role="img"
              aria-label={sum?.avgMs != null ? `Response time over the last ${spec.label}: average ${sum.avgMs} milliseconds, uptime ${sum.uptimePercent}%` : 'Response time'}
              onPointerMove={(e) => {
                if (!pts.length) return;
                const r = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - r.left) / r.width) * W;
                setHover(pts.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(pts[best]!.x - x) ? i : best), 0));
              }}
            >
              {pts.length > 1 && <path d={`${line} L${pts[pts.length - 1]!.x},${H} L${pts[0]!.x},${H} Z`} className="sp-spark-area" />}
              <path d={line} className="sp-spark-line" vectorEffect="non-scaling-stroke" />
              {fails.map((f) => (
                <line key={f.x} x1={f.x} x2={f.x} y1="0" y2={H} className="sp-fail" vectorEffect="non-scaling-stroke" />
              ))}
              {h && <line x1={h.x} x2={h.x} y1="0" y2={H} className="sp-hover" vectorEffect="non-scaling-stroke" />}
            </svg>
            {h && (
              <div className="sp-tip" style={{ left: `${(h.x / W) * 100}%` }} role="status">
                <strong>{h.avgMs} ms</strong>
                <span>{dayFmt.format(new Date(h.t))}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

async function ok(path: string): Promise<boolean> {
  try {
    const res = await fetch(path, { cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

function Group({ title, rows }: { title: string; rows: ComponentRow[] }) {
  return (
    <section className="sp-group" aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.name}>
            <span className="sp-name">
              {r.name}
              {r.description && <span className="sp-desc">{r.description}</span>}
            </span>
            <span className={`sp-state tone-${componentTone(r.status)}`}>
              <StatusDot tone={componentTone(r.status) as Tone} />
              {r.status === 'unknown' ? 'Unknown' : humanize(r.status).replace(/^./, (c) => c.toUpperCase())}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * status.skystats.cc (and /status locally): SkyStats' own components and API response time, in the
 * familiar status-page layout, with a link out to Hypixel's own status page. Standalone, without the site's sidebar.
 */
export function StatusPage() {
  const [apiUp, setApiUp] = useState<boolean | null>(null);
  const [dbUp, setDbUp] = useState<boolean | null>(null);
  const [hypixel, setHypixel] = useState<HypixelStatus | null>(null);
  const [hypixelFailed, setHypixelFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const check = useCallback(async () => {
    const [a, d] = await Promise.all([ok('/healthz'), ok('/readyz')]);
    setApiUp(a);
    setDbUp(d);
    try {
      setHypixel(await api.status());
      setHypixelFailed(false);
    } catch {
      setHypixelFailed(true);
    }
    setCheckedAt(new Date());
  }, []);

  useEffect(() => {
    void check();
    const t = setInterval(() => document.visibilityState === 'visible' && void check(), REFRESH_MS);
    return () => clearInterval(t);
  }, [check]);

  useEffect(() => {
    document.title = 'SkyStats Status';
  }, []);

  const home = onStatusHost() ? 'https://skystats.cc' : '/';
  const ours = skystatsRows({ api: apiUp, db: dbUp, hypixel, hypixelFailed });
  const state = checkedAt ? overall(ours) : 'unknown';

  return (
    <div className="statuspage">
      <header className="sp-header">
        <a href={home} className="sp-brand">
          <img src="/favicon.svg" alt="" width={26} height={26} />
          <span>SkyStats</span>
          <span className="sp-brand-sub">Status</span>
        </a>
        <a href={home} className="sp-back">
          <span aria-hidden="true">&larr;</span> Back to SkyStats
        </a>
      </header>

      <main className="sp-main">
        <div className={`sp-banner sp-${state}`} role="status">
          {BANNER[state]}
        </div>

        <Group title="SkyStats" rows={ours} />
        <ResponseTime />
        <a className="sp-group sp-link" href="https://status.hypixel.net" target="_blank" rel="noreferrer">
          <span className="sp-name">
            Hypixel status
            <span className="sp-desc">Server and API status from Hypixel</span>
          </span>
          <span className="sp-link-go">status.hypixel.net &rarr;</span>
        </a>

        <p className="sp-foot muted small">
          {checkedAt ? `Last checked ${timeFmt.format(checkedAt)}, refreshes every minute.` : 'Checking…'} ·{' '}
          <a href={home}>skystats.cc</a>
        </p>
      </main>
    </div>
  );
}
