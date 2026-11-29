import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { sparkPath } from '../../lib/latency';
import { duration, gb, level, mb, pct, type Level } from '../../lib/staff';
import { Badge, Card, Notice } from '../../ui';

// /v1/staff/server is internal (staff only), so it's fetched directly rather than through the published client
interface HostSample { t: number; cpu: number; memUsed: number; load1: number }
export interface ServerStats {
  host: {
    hostname: string;
    cores: number;
    cpuPercent: number;
    load: { one: number; five: number; fifteen: number };
    memory: { total: number; used: number; available: number; swapTotal: number; swapUsed: number };
    disk: { total: number; used: number; free: number } | null;
    uptimeSeconds: number;
    battery: { percent: number; status: string; health: number | null } | null;
    temperatureC: number | null;
    api: { rss: number; heapUsed: number; uptimeSeconds: number; node: string };
    history: HostSample[];
    sampleEverySeconds: number;
  };
  database: { sizeBytes: string | number; connections: number; maxConnections: number; uptimeSeconds: number; biggest: { table: string; bytes: string | number }[] };
  queues: { name: string; waiting: number; active: number; failedLastHour: number }[];
}
interface Overview {
  counts: { accounts?: number; newThisWeek?: number; modActiveWeek?: number; discordLinked?: number; pendingSignups?: number; banned?: number };
  plans: { tier: string; status: string; n: number }[];
  lateJobs: string[];
}

const base = import.meta.env.VITE_API_URL ?? '';
const REFRESH_MS = 15_000;
const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function Stat({ label, value, sub, tone, bar }: { label: string; value: string; sub?: string; tone?: Level; bar?: number }) {
  return (
    <div className={`ui-card adm-stat ${tone ? `tone-${tone}` : ''}`}>
      <span className="adm-stat-label">{label}</span>
      <strong>{value}</strong>
      {bar !== undefined && (
        <span className="adm-meter" aria-hidden>
          <span style={{ width: `${Math.min(100, Math.max(0, bar))}%` }} />
        </span>
      )}
      {sub && <span className="adm-stat-sub">{sub}</span>}
    </div>
  );
}

function Spark({ title, values, format }: { title: string; values: number[]; format: (v: number) => string }) {
  const W = 400;
  const H = 80;
  const max = Math.max(...values, 0.001) * 1.1;
  const last = values[values.length - 1] ?? 0;
  return (
    <Card title={title} action={<span className="adm-spark-now">{format(last)}</span>}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="adm-spark" role="img" aria-label={`${title}: now ${format(last)}, peak ${format(Math.max(...values))}`}>
        <path d={`${sparkPath(values, W, H, max)} L${W},${H} L0,${H} Z`} className="sp-spark-area" />
        <path d={sparkPath(values, W, H, max)} className="sp-spark-line" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="adm-stat-sub">Peak {format(Math.max(...values))} · last hour</p>
    </Card>
  );
}

export function Dashboard() {
  const [s, setS] = useState<ServerStats | null>(null);
  const [o, setO] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [updated, setUpdated] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [res, ov] = await Promise.all([fetch(`${base}/v1/staff/server`, { credentials: 'include' }), api.staff.overview()]);
        if (!res.ok) throw new Error(res.status === 403 ? 'Staff only' : `Server returned ${res.status}`);
        const data = (await res.json()) as ServerStats;
        if (!alive) return;
        setS(data);
        setO(ov as unknown as Overview);
        setErr(null);
        setUpdated(Date.now());
      } catch (e) {
        if (alive) setErr((e as Error).message || 'Couldn’t load the dashboard');
      }
    };
    void load();
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (err && !s) return <Notice tone="bad">{err}</Notice>;
  if (!s) return <p className="muted">Loading…</p>;
  const h = s.host;
  const memPct = pct(h.memory.used, h.memory.total);
  const diskPct = h.disk ? pct(h.disk.used, h.disk.total) : 0;
  const perCore = h.load.one / Math.max(1, h.cores);
  const bat = h.battery;
  const c = o?.counts ?? {};
  const paid = (o?.plans ?? []).reduce<Record<string, number>>((m, p) => ((m[p.tier] = (m[p.tier] ?? 0) + p.n), m), {});

  return (
    <div className="adm-dash">
      <p className="adm-meta">
        {h.hostname} · up {duration(h.uptimeSeconds)} · refreshes every 15 s{updated ? `, last ${time(updated)}` : ''}
        {err ? ` · last refresh failed: ${err}` : ''}
      </p>

      {o && o.lateJobs.length > 0 && <Notice tone="warn">Late jobs: {o.lateJobs.join(', ')}</Notice>}

      <div className="adm-grid">
        <Stat label="Players" value={(c.accounts ?? 0).toLocaleString('en-GB')} sub={`${c.newThisWeek ?? 0} new this week`} />
        <Stat label="Mod active (7 days)" value={(c.modActiveWeek ?? 0).toLocaleString('en-GB')} sub={`${c.discordLinked ?? 0} with Discord linked`} />
        <Stat label="Pro" value={String(paid.pro ?? 0)} sub="paid and given" />
        <Stat label="Max" value={String(paid.max ?? 0)} sub={`${c.banned ?? 0} suspended · ${c.pendingSignups ?? 0} unfinished sign-ups`} />
      </div>

      <h2 className="section-title">Server</h2>
      <div className="adm-grid">
        <Stat label="CPU" value={`${h.cpuPercent.toFixed(0)}%`} sub={`${h.cores} cores`} bar={h.cpuPercent} tone={level(h.cpuPercent, 70, 90)} />
        <Stat label="Load (1 / 5 / 15 min)" value={h.load.one.toFixed(2)} sub={`${h.load.five.toFixed(2)} / ${h.load.fifteen.toFixed(2)}`} bar={perCore * 100} tone={level(perCore, 0.8, 1.5)} />
        <Stat label="Memory" value={`${memPct}%`} sub={`${gb(h.memory.used)} of ${gb(h.memory.total)}`} bar={memPct} tone={level(memPct, 80, 92)} />
        {h.disk && <Stat label="Disk" value={`${diskPct}%`} sub={`${gb(h.disk.free)} free of ${gb(h.disk.total)}`} bar={diskPct} tone={level(diskPct, 80, 90)} />}
        {h.temperatureC !== null && <Stat label="Temperature" value={`${Math.round(h.temperatureC)}°C`} sub="hottest sensor" tone={level(h.temperatureC, 75, 85)} />}
        {bat && (
          <Stat
            label="Battery"
            value={`${bat.percent}%`}
            sub={`${bat.status === 'Discharging' ? 'On battery: is the charger unplugged?' : bat.status}${bat.health !== null ? ` · ${bat.health}% health` : ''}`}
            bar={bat.percent}
            tone={bat.status === 'Discharging' ? (bat.percent < 30 ? 'bad' : 'warn') : 'good'}
          />
        )}
      </div>

      {h.history.length > 1 ? (
        <div className="adm-grid adm-grid-3">
          <Spark title="CPU" values={h.history.map((p) => p.cpu)} format={(v) => `${v.toFixed(0)}%`} />
          <Spark title="Memory" values={h.history.map((p) => p.memUsed / 1e9)} format={(v) => `${v.toFixed(1)} GB`} />
          <Spark title="Load" values={h.history.map((p) => p.load1)} format={(v) => v.toFixed(2)} />
        </div>
      ) : (
        <p className="adm-stat-sub">History builds up while the API runs (one reading every {h.sampleEverySeconds} s, last hour kept).</p>
      )}

      <div className="adm-grid adm-grid-2">
        <Card title="Services">
          <dl className="adm-dl">
            <dt>API memory</dt><dd>{mb(h.api.rss)} (heap {mb(h.api.heapUsed)})</dd>
            <dt>API up</dt><dd>{duration(h.api.uptimeSeconds)} · Node {h.api.node}</dd>
            <dt>Database size</dt><dd>{gb(s.database.sizeBytes)}</dd>
            <dt>Connections</dt><dd>{s.database.connections} of {s.database.maxConnections}</dd>
            <dt>Database up</dt><dd>{duration(s.database.uptimeSeconds)}</dd>
          </dl>
          <h3 className="adm-sub">Biggest tables</h3>
          <dl className="adm-dl">
            {s.database.biggest.map((b) => (
              <div key={b.table} className="adm-dl-row"><dt>{b.table}</dt><dd>{mb(b.bytes)}</dd></div>
            ))}
          </dl>
        </Card>
        <Card title="Queues">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th>Queue</th><th className="num">Waiting</th><th className="num">Running</th><th className="num">Failed (1h)</th></tr>
              </thead>
              <tbody>
                {s.queues.map((q) => (
                  <tr key={q.name}>
                    <td>{q.name}{(q.failedLastHour > 0 || q.waiting > 100) && <> <Badge tone="warn">check</Badge></>}</td>
                    <td className="num">{q.waiting}</td>
                    <td className="num">{q.active}</td>
                    <td className="num">{q.failedLastHour}</td>
                  </tr>
                ))}
                {s.queues.length === 0 && <tr><td colSpan={4} className="muted">No queued jobs</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
