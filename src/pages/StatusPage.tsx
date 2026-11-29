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

function usePersisted<T extends string>(key: string, allowed: T[], fallback: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const x = window.localStorage.getItem(key) as T | null;
      return x && allowed.includes(x) ? x : fallback;
    } catch {
      return fallback;
    }
  });
  return [
    v,
    (n: T) => {
      setV(n);
      try {
        window.localStorage.setItem(key, n);
      } catch {
        /* this visit only */
      }
    },
  ] as const;
}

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
  const [series, setSeries] = usePersisted<'average' | 'slowest'>('ss:latency-series', ['average', 'slowest'], 'average');
  const [view, setView] = usePersisted<'steps' | 'bars'>('ss:latency-view', ['steps', 'bars'], 'steps');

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

  const spec = RANGES.find((r) => r.key === range)!;
  const end = Date.now();
  const start = end - spec.hours * 3_600_000;
  const span = end - start;
  const bucketMs = (data?.bucketSeconds ?? 60) * 1000;
  const value = (b: LatencyBucket) => (series === 'slowest' ? b.maxMs : b.avgMs);
  const pts = (data?.buckets ?? [])
    .filter((b) => value(b) !== null)
    .map((b) => {
      const t0 = new Date(b.t).getTime();
      return { ...b, v: value(b)!, x0: Math.max(0, (t0 - start) / span), x1: Math.min(1, (t0 + bucketMs - start) / span) };
    });
  const top = niceCeil(Math.max(...pts.map((p) => p.v), 50));
  const W = 1000;
  const H = 240;
  const px = (f: number) => f * W;
  const py = (v: number) => H - (v / top) * H;

  // Straight lines only: hold each reading across its time slot, then step up or down to the next.
  // Where the probe has a hole (outage or restart) the line stops instead of bridging it.
  let line = '';
  let area = '';
  let runStart = 0;
  pts.forEach((p, i) => {
    const prev = pts[i - 1];
    const joined = prev && p.x0 * span - prev.x1 * span <= bucketMs * 2;
    if (!joined) {
      if (prev) area += `V${H} H${px(runStart)} Z `;
      line += `M${px(p.x0).toFixed(1)},${py(p.v).toFixed(1)} `;
      area += `M${px(p.x0).toFixed(1)},${H} V${py(p.v).toFixed(1)} `;
      runStart = p.x0;
    } else {
      line += `V${py(p.v).toFixed(1)} `;
      area += `V${py(p.v).toFixed(1)} `;
    }
    line += `H${px(p.x1).toFixed(1)} `;
    area += `H${px(p.x1).toFixed(1)} `;
  });
  if (pts.length) area += `V${H} H${px(runStart)} Z`;
  const fails = (data?.buckets ?? []).filter((b) => b.failed > 0).map((b) => ({ k: b.t, x: (new Date(b.t).getTime() - start) / span, w: bucketMs / span, failed: b.failed }));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const xticks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ f, label: axisLabel(new Date(start + f * span), range) }));
  const sum = data?.summary;
  const h = hover !== null ? pts[hover] : null;
  const hx = h ? (h.x0 + h.x1) / 2 : 0;
  const unit = series === 'slowest' ? 'slowest' : 'average';

  return (
    <section className="sp-card sp-metric" aria-label="Public API response time">
      <div className="sp-card-head">
        <div>
          <h2>Response time</h2>
          <p className="muted small">How long the public API takes to answer, checked by our server every minute.</p>
        </div>
        <div className="sp-controls">
          <Segmented label="Show" value={series} options={[{ key: 'average', label: 'Average' }, { key: 'slowest', label: 'Slowest' }]} onChange={setSeries} className="sp-range" />
          <Segmented label="Chart" value={view} options={[{ key: 'steps', label: 'Steps' }, { key: 'bars', label: 'Bars' }]} onChange={setView} className="sp-range" />
          <Segmented label="Time range" value={range} options={RANGES.map((r) => ({ key: r.key, label: r.label }))} onChange={pick} className="sp-range" />
        </div>
      </div>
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
        <div className="sp-plot">
          <div className="sp-yaxis" aria-hidden="true">
            {[...ticks].reverse().map((t) => (
              <span key={t}>{Math.round(t)} ms</span>
            ))}
          </div>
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
                const f = (e.clientX - r.left) / r.width;
                setHover(pts.reduce((best, p, i) => (Math.abs((p.x0 + p.x1) / 2 - f) < Math.abs((pts[best]!.x0 + pts[best]!.x1) / 2 - f) ? i : best), 0));
              }}
            >
              {ticks.map((t) => (
                <line key={t} x1="0" x2={W} y1={py(t)} y2={py(t)} className="sp-grid" vectorEffect="non-scaling-stroke" />
              ))}
              {fails.map((f) => (
                <rect key={f.k} x={px(f.x)} width={Math.max(px(f.w), 2)} y="0" height={H} className="sp-fail" />
              ))}
              {view === 'steps' ? (
                <>
                  <path d={area} className="sp-spark-area" />
                  <path d={line} className="sp-spark-line" vectorEffect="non-scaling-stroke" />
                </>
              ) : (
                pts.map((p) => <rect key={p.t} x={px(p.x0)} width={Math.max(px(p.x1 - p.x0) - 1, 1)} y={py(p.v)} height={H - py(p.v)} className="sp-bar" />)
              )}
              {h && <line x1={px(hx)} x2={px(hx)} y1="0" y2={H} className="sp-hover" vectorEffect="non-scaling-stroke" />}
            </svg>
            {h && (
              <div className="sp-tip" style={{ left: `${Math.min(Math.max(hx * 100, 12), 88)}%` }} role="status">
                <strong>{h.v} ms {unit}</strong>
                <span>{dayFmt.format(new Date(h.t))}</span>
                {h.samples > 1 && <span>{h.samples} checks{h.maxMs != null && series === 'average' ? `, slowest ${h.maxMs} ms` : ''}{h.failed ? `, ${h.failed} failed` : ''}</span>}
              </div>
            )}
          </div>
          <div className="sp-xaxis" aria-hidden="true">
            {xticks.map((x) => (
              <span key={x.f}>{x.label}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function niceCeil(v: number) {
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * mag >= v) return m * mag;
  return 10 * mag;
}
const hm = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const dm = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' });
function axisLabel(d: Date, range: Range) {
  return range === '7d' ? dm.format(d) : hm.format(d);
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
    <section className="sp-card sp-components" aria-label={title}>
      <div className="sp-card-head"><h2>{title}</h2></div>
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
        <div className={`sp-hero sp-${state}`} role="status">
          <span className="sp-hero-dot" aria-hidden="true" />
          <div>
            <strong>{BANNER[state]}</strong>
            <span className="muted small">{checkedAt ? `Checked ${timeFmt.format(checkedAt)}, refreshes every minute` : 'Checking…'}</span>
          </div>
        </div>

        <Group title="SkyStats" rows={ours} />
        <ResponseTime />
        <a className="sp-card sp-link" href="https://status.hypixel.net" target="_blank" rel="noreferrer">
          <span className="sp-name">
            Hypixel status
            <span className="sp-desc">Server and API status from Hypixel</span>
          </span>
          <span className="sp-link-go">status.hypixel.net &rarr;</span>
        </a>

        <p className="sp-foot muted small">
          <a href={home}>skystats.cc</a>
        </p>
      </main>
    </div>
  );
}
