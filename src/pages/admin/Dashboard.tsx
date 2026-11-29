import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { duration, gb, level, mb, pct, type Level } from '../../lib/staff';
import { Badge, Card, Notice, Segmented } from '../../ui';
import { DailyBars, Donut, Funnel, HBars, MultiLine, num, type FunnelStep, type Part } from './charts';
import { LINK_GROUPS } from './links';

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
interface Trends {
  range: number;
  days: { day: string; signups: number; activePlayers: number; sessions: number; staffActions: number; pairingsStarted: number; pairingsClaimed: number; discordLinks: number }[];
  modVersions: { version: string; players: number }[];
  funnel: { trackingOn?: number; total?: number; discordLinked?: number; everUsedMod?: number };
  steps: FunnelStep[];
  pendingDiscordSignups: number;
  signupHours: { hour: number; signups: number }[];
  retention: { cohort: number; retained: number };
}
type Range = 7 | 30 | 90;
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

function Spark({ title, history, pick, format }: { title: string; history: HostSample[]; pick: (p: HostSample) => number; format: (v: number) => string }) {
  const values = history.map(pick);
  const last = values[values.length - 1] ?? 0;
  const first = history[0]?.t ?? 0;
  const lastT = history[history.length - 1]?.t ?? 0;
  return (
    <Card title={title} action={<span className="adm-spark-now">{format(last)}</span>}>
      <MultiLine
        label={title}
        days={history.map((p) => String(p.t))}
        titles={history.map((p) => time(p.t))}
        axis={[time(first), time(first + (lastT - first) / 2), time(lastT)]}
        format={format}
        series={[{ name: title, values, cls: 'adm-c1' }]}
      />
      <p className="adm-stat-sub">Peak {format(Math.max(...values))} · last hour</p>
    </Card>
  );
}

export function Dashboard() {
  const [s, setS] = useState<ServerStats | null>(null);
  const [o, setO] = useState<Overview | null>(null);
  const [trends, setTrends] = useState<Trends | null>(null);
  const [range, setRange] = useState<Range>(30);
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
    const loadTrends = async () => {
      try {
        const res = await fetch(`${base}/v1/staff/trends?range=${range}`, { credentials: 'include' });
        if (res.ok && alive) setTrends((await res.json()) as Trends);
      } catch {
        /* the graphs just stay empty */
      }
    };
    void load();
    void loadTrends();
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), REFRESH_MS);
    const t2 = setInterval(() => document.visibilityState === 'visible' && void loadTrends(), 5 * REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(t);
      clearInterval(t2);
    };
  }, [range]);

  if (err && !s) return <Notice tone="bad">{err}</Notice>;
  if (!s) return <p className="muted">Loading…</p>;
  const h = s.host;
  const memPct = pct(h.memory.used, h.memory.total);
  const diskPct = h.disk ? pct(h.disk.used, h.disk.total) : 0;
  const perCore = h.load.one / Math.max(1, h.cores);
  const bat = h.battery;
  const c = o?.counts ?? {};
  const paid = (o?.plans ?? []).reduce<Record<string, number>>((m, p) => ((m[p.tier] = (m[p.tier] ?? 0) + p.n), m), {});
  const planN = (tier: string, given: boolean) => (o?.plans ?? []).filter((p) => p.tier === tier && (p.status === 'comp') === given).reduce((n, p) => n + p.n, 0);
  const totalPlayers = c.accounts ?? 0;
  const planParts: Part[] = [
    { label: 'Free', value: Math.max(0, totalPlayers - (paid.pro ?? 0) - (paid.max ?? 0)), cls: 'adm-c0' },
    { label: 'Pro (paid)', value: planN('pro', false), cls: 'adm-c1' },
    { label: 'Pro (given)', value: planN('pro', true), cls: 'adm-c2' },
    { label: 'Max (paid)', value: planN('max', false), cls: 'adm-c3' },
    { label: 'Max (given)', value: planN('max', true), cls: 'adm-c4' },
  ].filter((p) => p.value > 0);
  const f = trends?.funnel ?? {};
  const today = trends?.days[trends.days.length - 1];
  const yesterday = trends?.days[trends.days.length - 2];
  const ret = trends?.retention ?? { cohort: 0, retained: 0 };
  const pctOf = (n = 0) => (f.total ? `${Math.round((100 * n) / f.total)}%` : '');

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

      <div className="adm-grid">
        <Stat label="New today" value={num(today?.signups ?? 0)} sub={`${num(yesterday?.signups ?? 0)} yesterday`} />
        <Stat label="Players on the mod today" value={num(today?.activePlayers ?? 0)} sub={`${num(today?.sessions ?? 0)} play sessions`} />
        <Stat label="Came back (week-old sign-ups)" value={ret.cohort ? `${Math.round((100 * ret.retained) / ret.cohort)}%` : '–'} sub={ret.cohort ? `${ret.retained} of ${ret.cohort} used the mod in the last 7 days` : 'not enough sign-ups yet'} />
        <Stat label="Waiting to pair Minecraft" value={num(trends?.pendingDiscordSignups ?? c.pendingSignups ?? 0)} sub="signed in with Discord, no account yet" />
      </div>

      <div className="adm-head">
        <h2 className="section-title">Players</h2>
        <Segmented label="Time range" value={String(range) as '7' | '30' | '90'} options={[{ key: '7', label: '7 days' }, { key: '30', label: '30 days' }, { key: '90', label: '90 days' }]} onChange={(v) => setRange(Number(v) as Range)} className="sp-range" />
      </div>
      <div className="adm-grid adm-grid-3">
        <Card title="New players per day" action={<span className="adm-stat-sub">{range} days</span>}>
          {trends ? <DailyBars points={trends.days.map((d) => ({ day: d.day, v: d.signups }))} label="New players per day" /> : <p className="muted">Loading…</p>}
        </Card>
        <Card title="Players using the mod" action={<span className="adm-stat-sub">per day</span>}>
          {trends ? (
            <MultiLine
              label="Players using the mod"
              days={trends.days.map((d) => d.day)}
              series={[
                { name: 'Players', values: trends.days.map((d) => d.activePlayers), cls: 'adm-c1' },
                { name: 'Play sessions', values: trends.days.map((d) => d.sessions), cls: 'adm-c2' },
              ]}
            />
          ) : (
            <p className="muted">Loading…</p>
          )}
        </Card>
        <Card title="Plans">
          <Donut parts={planParts.length ? planParts : [{ label: 'Free', value: totalPlayers, cls: 'adm-c0' }]} label="players" centre={num(totalPlayers)} />
        </Card>
      </div>

      <h2 className="section-title">Where people give up</h2>
      <div className="adm-grid adm-grid-2">
        <Card title="Sign-up funnel" action={<span className="adm-stat-sub">{range} days</span>}>
          {trends && (trends.steps ?? []).length > 0 ? <Funnel steps={trends.steps ?? []} /> : <p className="muted">Loading…</p>}
          <p className="adm-stat-sub adm-funnel-help">Each step counts people who started in this window. “Stopped here” is how many fell away between that step and the one before.</p>
        </Card>
        <div className="adm-col">
          <Card title="Link codes shown and used" action={<span className="adm-stat-sub">per day</span>}>
            {trends ? (
              <MultiLine
                label="Link codes"
                days={trends.days.map((d) => d.day)}
                series={[
                  { name: 'Codes shown', values: trends.days.map((d) => d.pairingsStarted), cls: 'adm-c2' },
                  { name: 'Used in the mod', values: trends.days.map((d) => d.pairingsClaimed), cls: 'adm-c1' },
                  { name: 'Discord linked', values: trends.days.map((d) => d.discordLinks), cls: 'adm-c3' },
                ]}
              />
            ) : (
              <p className="muted">Loading…</p>
            )}
          </Card>
          <Card title="When people sign up" action={<span className="adm-stat-sub">hour of day, UTC, 30 days</span>}>
            {trends ? <DailyBars points={(trends.signupHours ?? []).map((x) => ({ day: String(x.hour), v: x.signups }))} label="Sign-ups by hour" labelFor={(h) => `${h.padStart(2, '0')}:00`} /> : <p className="muted">Loading…</p>}
          </Card>
        </div>
      </div>
      <div className="adm-grid adm-grid-3">
        <Card title="Mod versions in use">
          {trends && trends.modVersions.length > 0 ? <HBars rows={trends.modVersions.map((m) => ({ label: m.version, value: m.players }))} /> : <p className="muted">No mod versions reported yet.</p>}
        </Card>
        <Card title="Feature use" action={<span className="adm-stat-sub">all players</span>}>
          <HBars
            rows={[
              { label: 'Linked Discord', value: f.discordLinked ?? 0, note: pctOf(f.discordLinked) },
              { label: 'Used the mod', value: f.everUsedMod ?? 0, note: pctOf(f.everUsedMod) },
              { label: 'Tracking on', value: f.trackingOn ?? 0, note: pctOf(f.trackingOn) },
            ]}
            max={f.total || undefined}
          />
        </Card>
        <Card title="Staff actions" action={<span className="adm-stat-sub">{range} days</span>}>
          {trends ? <DailyBars points={trends.days.map((d) => ({ day: d.day, v: d.staffActions }))} label="Staff actions per day" /> : <p className="muted">Loading…</p>}
        </Card>
      </div>

      <h2 className="section-title">Services and consoles</h2>
      <div className="adm-links">
        {LINK_GROUPS.map((g) => (
          <Card key={g.title} title={g.title}>
            <ul className="adm-linklist">
              {g.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer">
                    <strong>{l.label}</strong>
                    <span className="muted small">{l.note}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        ))}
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
          <Spark title="CPU" history={h.history} pick={(p) => p.cpu} format={(v) => `${v.toFixed(0)}%`} />
          <Spark title="Memory" history={h.history} pick={(p) => p.memUsed / 1e9} format={(v) => `${v.toFixed(1)} GB`} />
          <Spark title="Load" history={h.history} pick={(p) => p.load1} format={(v) => v.toFixed(2)} />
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
            <dt>Connections</dt><dd>{s.database.connections} of {s.database.maxConnections} ({pct(s.database.connections, s.database.maxConnections)}%)</dd>
            <dt>Database up</dt><dd>{duration(s.database.uptimeSeconds)}</dd>
          </dl>
          <h3 className="adm-sub">Biggest tables</h3>
          <HBars rows={s.database.biggest.map((b) => ({ label: b.table, value: Number(b.bytes) }))} format={(n) => mb(n)} />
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
