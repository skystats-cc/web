import type { HypixelStatus } from '@skystats/api-client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Footer } from '../components/Footer';
import { api } from '../lib/api';
import { LINKS, onStatusHost } from '../lib/links';
import { INCIDENTS } from '../lib/incidents';
import { overall, skystatsRows, type ComponentRow } from '../lib/selfStatus';
import { dailyBars, uptimeText, type Day, type DayState } from '../lib/uptimeDays';
import { JumpList, Segmented } from '../ui';

const REFRESH_MS = 60_000;
const hm = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const dm = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const dayHm = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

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

async function loadLatency(range: Range): Promise<Latency> {
  const res = await fetch(`/v1/api/latency?range=${range}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as Latency;
}

/** Live state of one row as the short mono word and bar colour */
function short(status: string): { word: string; day: DayState } {
  if (status === 'operational') return { word: 'ok', day: 'ok' };
  if (status === 'degraded_performance' || status === 'partial_outage') return { word: 'slow', day: 'slow' };
  if (status === 'major_outage') return { word: 'down', day: 'down' };
  return { word: '…', day: 'none' };
}
const DAY_WORD: Record<DayState, string> = { ok: 'no problems', slow: 'some checks failed', down: 'down', none: 'no data' };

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
        const d = await loadLatency(range);
        if (alive) {
          setData(d);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    setData(null);
    setHover(null);
    void load();
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), REFRESH_MS);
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
  const pts = (data?.buckets ?? [])
    .filter((b) => b.avgMs !== null)
    .map((b) => {
      const t0 = new Date(b.t).getTime();
      return { ...b, v: b.avgMs!, x0: Math.max(0, (t0 - start) / span), x1: Math.min(1, (t0 + bucketMs - start) / span) };
    });
  const top = niceCeil(Math.max(...pts.map((p) => p.v), 50) * 1.15);
  const W = 1000;
  const H = 180;
  const px = (f: number) => f * W;
  const py = (v: number) => H - (v / top) * H;

  // Straight lines only: hold each reading across its slot, then step to the next. Holes (outage, restart) break the line.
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
  const fails = (data?.buckets ?? []).filter((b) => b.failed > 0).map((b) => ({ k: b.t, x: (new Date(b.t).getTime() - start) / span, w: bucketMs / span }));
  const grid = [0.25, 0.5, 0.75].map((f) => f * top);
  const axis = [0, 0.5, 1].map((f) => (f === 1 ? 'Now' : range === '7d' ? dm.format(new Date(start + f * span)) : hm.format(new Date(start + f * span))));
  const sum = data?.summary;
  const last = pts[pts.length - 1];
  const h = hover !== null ? pts[hover] : null;
  const hx = h ? (h.x0 + h.x1) / 2 : 0;

  return (
    <section id="sp-lat" className="sp2-card sp2-pad" aria-labelledby="sp-lat-h">
      <div className="sp2-row">
        <div className="sp2-titles">
          <h2 id="sp-lat-h">API response time</h2>
          <span className="sp2-sub">Checked by our server every minute</span>
        </div>
        <Segmented label="Time range" value={range} options={RANGES.map((r) => ({ key: r.key, label: r.key }))} onChange={pick} className="sp2-range" />
      </div>
      <dl className="sp2-stats">
        <div><dt>Average</dt><dd>{sum?.avgMs != null ? `${sum.avgMs} ms` : '–'}</dd></div>
        <div><dt>Slowest 5%</dt><dd>{sum?.p95Ms != null ? `${sum.p95Ms} ms` : '–'}</dd></div>
        <div><dt>Right now</dt><dd>{last ? `${last.v} ms` : '–'}</dd></div>
        <div><dt>Uptime</dt><dd>{sum?.uptimePercent != null ? `${sum.uptimePercent}%` : '–'}</dd></div>
      </dl>
      {failed && !data ? (
        <p className="sp2-sub">The response time history isn&rsquo;t available right now.</p>
      ) : data && pts.length === 0 ? (
        <p className="sp2-sub">No checks recorded in this time range yet.</p>
      ) : (
        <>
          <div className="sp2-readout" role="status">
            {h ? `${dayHm.format(new Date(h.t))} · ${h.v} ms${h.failed ? `, ${h.failed} failed` : ''}` : last ? `Now ${last.v} ms` : ' '}
          </div>
          <div className="sp2-chart" onPointerLeave={() => setHover(null)}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="sp2-spark"
              role="img"
              aria-label={sum?.avgMs != null ? `API response time over the last ${spec.label}: average ${sum.avgMs} milliseconds, uptime ${sum.uptimePercent}%` : 'API response time'}
              onPointerMove={(e) => {
                if (!pts.length) return;
                const r = e.currentTarget.getBoundingClientRect();
                const f = (e.clientX - r.left) / r.width;
                setHover(pts.reduce((best, p, i) => (Math.abs((p.x0 + p.x1) / 2 - f) < Math.abs((pts[best]!.x0 + pts[best]!.x1) / 2 - f) ? i : best), 0));
              }}
            >
              {grid.map((t) => (
                <line key={t} x1="0" x2={W} y1={py(t)} y2={py(t)} className="sp2-grid" vectorEffect="non-scaling-stroke" />
              ))}
              {fails.map((f) => (
                <rect key={f.k} x={px(f.x)} width={Math.max(px(f.w), 2)} y="0" height={H} className="sp2-fail" />
              ))}
              <path d={area} className="sp2-area" />
              <path d={line} className="sp2-line" vectorEffect="non-scaling-stroke" />
              {h && <line x1={px(hx)} x2={px(hx)} y1="0" y2={H} className="sp2-hover" vectorEffect="non-scaling-stroke" />}
            </svg>
          </div>
          <div className="sp2-axis" aria-hidden="true">
            {axis.map((a) => (
              <span key={a}>{a}</span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function niceCeil(v: number) {
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * mag >= v) return m * mag;
  return 10 * mag;
}

async function ok(path: string): Promise<boolean> {
  try {
    const res = await fetch(path, { cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

interface Service extends ComponentRow {
  word: string;
  bars: Day[];
  uptime: string | null;
}

function Bars({ name, bars }: { name: string; bars: Day[] }) {
  return (
    <div className="sp2-bars" role="img" aria-label={`${name}, last 90 days: ${bars.filter((b) => b.state === 'none').length} days without data, ${bars.filter((b) => b.state === 'down' || b.state === 'slow').length} days with problems`}>
      {bars.map((b) => (
        <span key={b.start} className={`sp2-day d-${b.state}`} title={`${dm.format(new Date(b.start))}: ${DAY_WORD[b.state]}`} />
      ))}
    </div>
  );
}

/** Headline for the outage header: the worst row */
function headline(rows: Service[]) {
  const worst = rows.find((r) => r.word === 'down') ?? rows.find((r) => r.word === 'slow');
  if (!worst) return null;
  return worst.word === 'down' ? `${worst.name} is down` : `${worst.name} is slow`;
}

const JUMPS = [
  { id: 'sp-svc', label: 'Services' },
  { id: 'sp-lat', label: 'Response time' },
  { id: 'sp-inc', label: 'Incident log' },
  { id: 'sp-hyp', label: 'Hypixel status' },
];

/**
 * status.skystats.cc (and /status locally), board StatusMix: the shared sidebar with Status active, a small
 * "n/m up" indicator in the header instead of a big banner, a full-width outage header only while something is wrong,
 * services with 90-day bars, API response time, the incident log and a link to Hypixel's status page.
 */
export function StatusPage() {
  const [apiUp, setApiUp] = useState<boolean | null>(null);
  const [dbUp, setDbUp] = useState<boolean | null>(null);
  const [hypixel, setHypixel] = useState<HypixelStatus | null>(null);
  const [hypixelFailed, setHypixelFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [week, setWeek] = useState<LatencyBucket[]>([]);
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
    try {
      setWeek((await loadLatency('7d')).buckets);
    } catch {
      /* keep the last bars */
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
  const rows = skystatsRows({ api: apiUp, db: dbUp, hypixel, hypixelFailed });
  const state = checkedAt ? overall(rows) : 'unknown';
  const services: Service[] = useMemo(
    () =>
      rows.map((r) => {
        const s = short(r.status);
        // Only the API has check history so far (the server keeps 7 days of probes); the rest show today live
        const bars = dailyBars(r.name === 'API' ? week : [], 90, Date.now(), checkedAt ? s.day : 'none');
        return { ...r, word: s.word, bars, uptime: r.name === 'API' ? uptimeText(bars) : null };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(rows), week, checkedAt],
  );
  const up = services.filter((s) => s.word === 'ok').length;
  const title = headline(services);
  const live = title && checkedAt ? { title, level: services.some((s) => s.word === 'down') ? 'ERROR' : 'WARN ', since: checkedAt } : null;
  const tone = state === 'outage' ? 'bad' : state === 'degraded' ? 'warn' : state === 'operational' ? 'good' : 'unknown';

  return (
    <div className="sp2">
      {live && (
        <a href="#sp-inc" className={`sp2-alert tone-${tone}`}>
          <span className="sp2-alert-dot" aria-hidden="true" />
          <span className="sp2-alert-text">
            <strong>{live.title}</strong>
            <span>Detected {hm.format(live.since)} · checked {checkedAt ? hm.format(checkedAt) : '…'}</span>
          </span>
          <span className="sp2-alert-go">Details →</span>
        </a>
      )}
      <header className="sp2-head">
        <span className="sp2-host">
          <span className="sp2-hl">status</span>.skystats.cc
        </span>
        <span className="sp2-head-right">
          <span className={`sp2-sum tone-${tone}`} role="status">
            <span className="sp2-dot" aria-hidden="true" />
            <span className="sp2-sum-text">{checkedAt ? `${up}/${services.length} up` : 'checking'}</span>
            <span>· {checkedAt ? hm.format(checkedAt) : '--:--'}</span>
          </span>
          <a href={home}>Back to skystats.cc</a>
        </span>
      </header>

      <div className="sp2-body">
        <main id="content" className="sp2-main">
          <section id="sp-svc" className="sp2-card" aria-labelledby="sp-svc-h">
            <div className="sp2-card-head">
              <h2 id="sp-svc-h">Services</h2>
              <span className="sp2-mono-muted">last 90 days</span>
            </div>
            {services.map((s) => (
              <div key={s.name} className="sp2-svc">
                <div className="sp2-svc-line">
                  <span className="sp2-svc-name" title={s.description}>{s.name}</span>
                  <span className="sp2-leader" aria-hidden="true" />
                  <span className={`sp2-word w-${s.word === '…' ? 'none' : s.word}`}>{s.word}</span>
                  <span className="sp2-up">{s.uptime ?? '–'}</span>
                </div>
                <Bars name={s.name} bars={s.bars} />
              </div>
            ))}
          </section>

          <ResponseTime />

          <section id="sp-inc" className="sp2-card sp2-pad" aria-labelledby="sp-inc-h">
            <h2 id="sp-inc-h">Incident log</h2>
            {live && (
              <div className="sp2-inc">
                <span className="sp2-mono-muted">{live.since.toISOString().slice(0, 10)}</span>
                <span className={`sp2-level ${live.level.trim() === 'ERROR' ? 'w-down' : 'w-slow'}`}>{live.level}</span>
                <span className="sp2-inc-text">
                  <span><strong>{live.title}</strong> <span className="sp2-mono-muted">· ongoing · investigating</span></span>
                  <span className="sp2-sub">Spotted by this page&rsquo;s live checks.</span>
                </span>
              </div>
            )}
            {INCIDENTS.map((i) => (
              <div key={`${i.date}-${i.title}`} className="sp2-inc">
                <span className="sp2-mono-muted">{i.date}</span>
                <span className={`sp2-level ${i.level === 'ERROR' ? 'w-down' : 'w-slow'}`}>{i.level === 'ERROR' ? 'ERROR' : 'WARN '}</span>
                <span className="sp2-inc-text">
                  <span><strong>{i.title}</strong> <span className="sp2-mono-muted">· {i.duration} · resolved</span></span>
                  {i.body && <span className="sp2-sub">{i.body}</span>}
                </span>
              </div>
            ))}
            {!live && INCIDENTS.length === 0 && <p className="sp2-sub sp2-empty">No incidents recorded.</p>}
          </section>

          <section id="sp-hyp" className="sp2-card sp2-pad sp2-row" aria-labelledby="sp-hyp-h">
            <div className="sp2-titles">
              <h2 id="sp-hyp-h">Hypixel status</h2>
              <span className="sp2-sub">If Hypixel is down, bazaar prices and mod sync slow down too.</span>
            </div>
            <a href="https://status.hypixel.net" target="_blank" rel="noreferrer" className="sp2-mono-link">status.hypixel.net ↗</a>
          </section>
        </main>

        <aside className="sp2-rail" aria-label="On this page">
          <JumpList items={JUMPS} label="On this page" />
          <div className="sp2-card sp2-mini">
            {services.map((s) => (
              <span key={s.name} className="sp2-mini-row">
                <span className={`sp2-dot w-${s.word === '…' ? 'none' : s.word}`} aria-hidden="true" />
                <span className="grow">{s.name}</span>
                <span className={`sp2-word w-${s.word === '…' ? 'none' : s.word}`}>{s.word}</span>
              </span>
            ))}
          </div>
          <a href="https://status.hypixel.net" target="_blank" rel="noreferrer" className="sp2-card sp2-out">
            Hypixel status <span aria-hidden="true">↗</span>
          </a>
          {LINKS.discord && (
            <a href={LINKS.discord} target="_blank" rel="noreferrer" className="sp2-card sp2-out">
              Alerts in Discord #status <span aria-hidden="true">↗</span>
            </a>
          )}
        </aside>
      </div>
      <Footer />
    </div>
  );
}
