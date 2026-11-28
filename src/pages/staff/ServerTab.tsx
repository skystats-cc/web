import { useEffect, useState } from 'react';
import { LineChart } from '../../components/LineChart';

// The staff server dashboard. /v1/staff/server is internal (staff only), so it's fetched directly
// rather than through the published API client.
interface HostSample { t: number; cpu: number; memUsed: number; load1: number }
interface ServerStats {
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

const base = import.meta.env.VITE_API_URL ?? '';
const gb = (b: number | string) => `${(Number(b) / 1e9).toFixed(Number(b) >= 1e10 ? 0 : 1)} GB`;
const mb = (b: number | string) => `${Math.round(Number(b) / 1e6).toLocaleString('en-GB')} MB`;
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
const ago = (s: number) => {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
};
const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
type Tone = 'good' | 'warn' | 'bad';
const tone = (v: number, warn: number, bad: number): Tone => (v >= bad ? 'bad' : v >= warn ? 'warn' : 'good');

function Tile({ label, value, sub, level, bar }: { label: string; value: string; sub?: string; level?: Tone; bar?: number }) {
  return (
    <div className={`card stat ${level ? `tone-${level}` : ''}`}>
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
      {bar !== undefined && (
        <span className="meter" aria-hidden>
          <span style={{ width: `${Math.min(100, Math.max(0, bar))}%` }} />
        </span>
      )}
      {sub && <span className="muted small">{sub}</span>}
    </div>
  );
}

export function ServerTab() {
  const [s, setS] = useState<ServerStats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [updated, setUpdated] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`${base}/v1/staff/server`, { credentials: 'include' });
        if (!res.ok) throw new Error(res.status === 403 ? 'Staff only' : `Server returned ${res.status}`);
        const data = (await res.json()) as ServerStats;
        if (alive) {
          setS(data);
          setErr(null);
          setUpdated(Date.now());
        }
      } catch (e) {
        if (alive) setErr((e as Error).message);
      }
    };
    void load();
    // Refresh while the tab is visible
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (err && !s) return <p className="error">{err}</p>;
  if (!s) return <p className="muted">Loading…</p>;
  const h = s.host;
  const memPct = pct(h.memory.used, h.memory.total);
  const diskPct = h.disk ? pct(h.disk.used, h.disk.total) : 0;
  const loadPerCore = h.load.one / Math.max(1, h.cores);
  const hist = h.history;
  const bat = h.battery;

  return (
    <>
      <p className="muted small">
        {h.hostname} · up {ago(h.uptimeSeconds)} · refreshes every 15 s{updated ? ` (last ${time(updated)})` : ''}
        {err ? ` · last refresh failed: ${err}` : ''}
      </p>
      <div className="grid stats server-stats">
        <Tile label="CPU" value={`${h.cpuPercent.toFixed(0)}%`} sub={`${h.cores} cores`} bar={h.cpuPercent} level={tone(h.cpuPercent, 70, 90)} />
        <Tile
          label="Load (1 / 5 / 15 min)"
          value={h.load.one.toFixed(2)}
          sub={`${h.load.five.toFixed(2)} / ${h.load.fifteen.toFixed(2)} · ${h.cores} cores`}
          bar={loadPerCore * 100}
          level={tone(loadPerCore, 0.8, 1.5)}
        />
        <Tile
          label="Memory"
          value={`${memPct}%`}
          sub={`${gb(h.memory.used)} of ${gb(h.memory.total)}${h.memory.swapUsed > 0 ? ` · swap ${gb(h.memory.swapUsed)}` : ''}`}
          bar={memPct}
          level={tone(memPct, 80, 92)}
        />
        {h.disk && <Tile label="Disk" value={`${diskPct}%`} sub={`${gb(h.disk.free)} free of ${gb(h.disk.total)}`} bar={diskPct} level={tone(diskPct, 80, 90)} />}
        {h.temperatureC !== null && <Tile label="Temperature" value={`${Math.round(h.temperatureC)}°C`} sub="hottest sensor" level={tone(h.temperatureC, 75, 85)} />}
        {bat && (
          <Tile
            label="Battery"
            value={`${bat.percent}%`}
            sub={`${bat.status === 'Discharging' ? 'On battery: is the charger unplugged?' : bat.status}${bat.health !== null ? ` · ${bat.health}% health` : ''}`}
            bar={bat.percent}
            level={bat.status === 'Discharging' ? (bat.percent < 30 ? 'bad' : 'warn') : bat.health !== null && bat.health < 60 ? 'warn' : 'good'}
          />
        )}
      </div>

      {hist.length > 1 ? (
        <div className="server-charts">
          <section className="card">
            <h2>CPU, last hour</h2>
            <LineChart points={hist.map((p) => ({ t: p.t, v: p.cpu }))} height={180} label="CPU use over the last hour" formatValue={(v) => `${v.toFixed(0)}%`} formatTime={time} />
          </section>
          <section className="card">
            <h2>Memory, last hour</h2>
            <LineChart
              points={hist.map((p) => ({ t: p.t, v: p.memUsed / 1e9 }))}
              height={180}
              label="Memory use over the last hour"
              formatValue={(v) => `${v.toFixed(1)} GB`}
              formatTime={time}
            />
          </section>
          <section className="card">
            <h2>Load, last hour</h2>
            <LineChart points={hist.map((p) => ({ t: p.t, v: p.load1 }))} height={180} label="1-minute load over the last hour" formatValue={(v) => v.toFixed(2)} formatTime={time} />
          </section>
        </div>
      ) : (
        <p className="muted small">History builds up while the API runs (one reading every {h.sampleEverySeconds} s, last hour kept).</p>
      )}

      <div className="grid charts-2">
        <section className="card">
          <h2>Services</h2>
          <ul className="list">
            <li><span>API process memory</span><span className="right">{mb(h.api.rss)} (heap {mb(h.api.heapUsed)})</span></li>
            <li><span>API up</span><span className="right">{ago(h.api.uptimeSeconds)} · Node {h.api.node}</span></li>
            <li><span>Database size</span><span className="right">{gb(s.database.sizeBytes)}</span></li>
            <li><span>Database connections</span><span className="right">{s.database.connections} of {s.database.maxConnections}</span></li>
            <li><span>Database up</span><span className="right">{ago(s.database.uptimeSeconds)}</span></li>
          </ul>
          <h3 className="small muted">Biggest tables</h3>
          <ul className="list small">
            {s.database.biggest.map((b) => (
              <li key={b.table}><span>{b.table}</span><span className="right">{mb(b.bytes)}</span></li>
            ))}
          </ul>
        </section>
        <section className="card table-wrap">
          <h2>Queues</h2>
          <table className="data">
            <thead>
              <tr><th>Queue</th><th className="num">Waiting</th><th className="num">Running</th><th className="num">Failed (1h)</th></tr>
            </thead>
            <tbody>
              {s.queues.map((q) => (
                <tr key={q.name} className={q.failedLastHour > 0 || q.waiting > 100 ? 'late' : ''}>
                  <td>{q.name}</td>
                  <td className="num">{q.waiting}</td>
                  <td className="num">{q.active}</td>
                  <td className="num">{q.failedLastHour}</td>
                </tr>
              ))}
              {s.queues.length === 0 && <tr><td colSpan={4} className="muted">No queued jobs</td></tr>}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
