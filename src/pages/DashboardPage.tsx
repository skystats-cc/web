import { useEffect, useMemo, useRef, useState } from 'react';
import { Skeleton } from '../components/Skeleton';
import { useAccountTheme } from '../lib/accountTheme';
import { api } from '../lib/api';
import { coins } from '../lib/format';
import { Link, useQueryParam } from '../lib/router';
import { useSession } from '../lib/session';
import { groupsApi, type BoardRow, type Compare, type Group } from '../lib/social2';
import { Button, Pills, StepChart, type StepSeries } from '../ui';

type Range = '24h' | '7d' | '30d' | '1y';
const RANGES: { key: Range; label: string; api: '1d' | '7d' | '30d' | '1y'; days: number; axis: string }[] = [
  { key: '24h', label: '24H', api: '1d', days: 1, axis: '24h ago' },
  { key: '7d', label: '7D', api: '7d', days: 7, axis: '7 days ago' },
  { key: '30d', label: '30D', api: '30d', days: 30, axis: '30 days ago' },
  { key: '1y', label: '1Y', api: '1y', days: 365, axis: '1 year ago' },
];
// Method colours, same order everywhere (Kuudra, Dungeons, flips, slayers, farming, the rest)
const PALETTE = ['#ff7a59', '#8b5cf6', '#2bb3ff', '#fb7185', '#3ddc97', '#ffb020', '#6b7078'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface Session { id: string; startedAt: string; endedAt: string; minutes: number; coins: number | null; coinsPerHour: number | null; activity: string | null }
interface Profile { id: string; name: string | null; coop: boolean; selected: boolean; members: { isYou: boolean }[] }

const hours = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m` : `${Math.round(m)}m`);
const when = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 86_400_000);
  const hm = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `Today, ${hm}`;
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'short' });
};

/** /dashboard: scope switcher, time range, KPIs, coins earned, deep dive (Pro / Max), sources, sessions, drops, alerts */
export function DashboardPage() {
  const { account, loading, reload } = useSession();
  const { tier } = useAccountTheme();
  const [range, setRange] = useQueryParam<Range>('range', RANGES.map((r) => r.key), '7d');
  const [deep, setDeep] = useState<'rates' | 'heat' | 'compare' | 'items'>('rates');
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [accounts, setAccounts] = useState<{ uuid: string; username: string | null; current: boolean }[]>([]);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [money, setMoney] = useState<{ t: number; v: number | null }[] | null>(null);
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [drops, setDrops] = useState<{ at: string; type: string; itemName: string | null }[]>([]);
  const [alerts, setAlerts] = useState<{ id: string; productId: string; op: string | null; threshold: number | null; active: boolean }[]>([]);
  const R = RANGES.find((r) => r.key === range)!;
  const free = tier === 'free';
  const gated = free && range === '1y';

  useEffect(() => {
    if (!account) return;
    api.me.profiles().then((r) => {
      setProfiles(r.profiles);
      setProfileId((p) => p ?? (r.profiles.find((x) => x.selected) ?? r.profiles[0])?.id ?? null);
    }).catch(() => setProfiles([]));
    api.discord.accounts().then((r) => setAccounts(r.accounts)).catch(() => setAccounts([]));
    api.alerts.list().then((r) => setAlerts(r.alerts.filter((a) => a.active))).catch(() => setAlerts([]));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!account) return;
    setSessions(null);
    api.insight.sessions(Math.min(R.days, 365)).then((r) => setSessions(r.sessions.filter((s) => !profileId || !s.profileId || s.profileId === profileId))).catch(() => setSessions([]));
    api.insight.drops(R.days).then((r) => setDrops(r.events)).catch(() => setDrops([]));
  }, [account?.uuid, R.days, profileId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!profileId || gated) return setMoney(gated ? [] : null);
    setMoney(null);
    api.me.money(profileId, R.api).then((r) => setMoney(r.points.map((p) => ({ t: new Date(p.t).getTime(), v: p.total ?? null })))).catch(() => setMoney([]));
  }, [profileId, R.api, gated]);

  const earned = useMemo<StepSeries[]>(() => {
    const pts = (money ?? []).filter((p) => p.v !== null);
    const first = pts[0]?.v ?? 0;
    return [{ name: 'Earned', color: 'var(--accent)', points: pts.map((p) => ({ t: p.t, v: (p.v ?? 0) - first })) }];
  }, [money]);
  const total = earned[0]!.points.at(-1)?.v ?? null;
  const netWorth = money?.filter((p) => p.v !== null).at(-1)?.v ?? null;
  const played = (sessions ?? []).reduce((a, s) => a + s.minutes, 0);
  const sessCoins = (sessions ?? []).reduce((a, s) => a + (s.coins ?? 0), 0);
  const rate = played ? (sessCoins / played) * 60 : null;

  const methods = useMemo(() => {
    const m = new Map<string, { coins: number; minutes: number }>();
    for (const s of sessions ?? []) {
      const k = s.activity ?? 'Other';
      const e = m.get(k) ?? { coins: 0, minutes: 0 };
      e.coins += Math.max(0, s.coins ?? 0);
      e.minutes += s.minutes;
      m.set(k, e);
    }
    return [...m.entries()].sort((a, b) => b[1].coins - a[1].coins).map(([name, e], i) => ({ name, ...e, color: PALETTE[Math.min(i, PALETTE.length - 1)]! }));
  }, [sessions]);
  const methodTotal = methods.reduce((a, m) => a + m.coins, 0);

  if (loading) return <main className="wrap dash"><Skeleton chart /></main>;
  if (!account)
    return (
      <main className="wrap dash">
        <div className="dash-empty">
          <h1 className="page-title">Dashboard</h1>
          <p className="muted">Sign in to see your coins, sessions and drops.</p>
          <Button variant="discord" href={api.discord.startUrl('login')}>Sign in with Discord</Button>
        </div>
      </main>
    );

  const profile = profiles?.find((p) => p.id === profileId) ?? null;
  return (
    <main className="wrap dash">
      <header className="dash-head">
        <div className="dash-title">
          <ScopeSwitcher
            accounts={accounts}
            profiles={profiles ?? []}
            current={{ kind: profile?.coop ? 'Co-op' : 'Viewing', name: profile?.coop ? (profile.name ?? 'Co-op') : account.username }}
            onAccount={async (uuid) => {
              await api.discord.switchTo(uuid);
              setProfileId(null);
              await reload();
            }}
            onProfile={setProfileId}
          />
          <h1>Dashboard</h1>
        </div>
        <Pills
          label="Time range"
          value={range}
          onChange={setRange}
          options={RANGES.map((r) => ({ key: r.key, label: <>{r.label}{free && r.key === '1y' && <span className="dash-pro">PRO</span>}</> }))}
        />
      </header>

      <div className="dash-kpis">
        <Kpi label="Coins earned" value={gated ? '—' : coins(total)} sub={gated ? 'Pro only' : `over ${R.label.toLowerCase()}`} good={!gated && (total ?? 0) > 0} />
        <Kpi label="Coins per hour" value={gated ? '—' : rate === null ? '—' : `${coins(rate)}/h`} sub="while playing" />
        <Kpi label="Time played" value={gated ? '—' : hours(played)} sub="tracked by the mod" />
        <Kpi label="Net worth" value={coins(netWorth)} sub="purse and banks" />
      </div>

      <section className="dash-card" aria-labelledby="earn">
        <div className="dash-card-head">
          <h2 id="earn">Coins earned</h2>
          <span className="muted small">{gated ? '' : `total ${coins(total)}`}</span>
        </div>
        <div className="dash-plot">
          {money === null ? (
            <div className="sk sk-chart" />
          ) : earned[0]!.points.length < 2 && !gated ? (
            <p className="muted small dash-none">Nothing yet for this range. Play with the mod on and it fills in.</p>
          ) : (
            <StepChart series={gated ? [{ name: 'Earned', color: 'var(--accent)', points: [{ t: 0, v: 0 }, { t: 1, v: 1 }] }] : earned} label="Coins earned over the selected range" format={(v) => `${coins(v)} so far`} dim={gated} />
          )}
          {gated && <Gate title="A year of history comes with Pro" text="Free keeps your last 30 days." cta="See Pro" />}
        </div>
        <div className="dash-axis muted small"><span>{R.axis}</span><span>Now</span></div>
      </section>

      <DeepDive tier={tier} view={deep} setView={setDeep} sessions={sessions ?? []} methods={methods} days={R.days} />

      <div className="dash-two">
        <section className="dash-card" aria-labelledby="src">
          <h2 id="src">Where it came from</h2>
          {sessions === null ? <Skeleton lines={4} /> : methods.length === 0 ? <p className="muted small">No sessions in this range yet.</p> : (
            <div className="dash-sources">
              {methods.slice(0, 6).map((m) => {
                const pct = methodTotal ? Math.round((m.coins / methodTotal) * 100) : 0;
                return (
                  <div key={m.name}>
                    <div className="dash-src-row"><span>{m.name}</span><span>{coins(m.coins)} <span className="muted">{pct}%</span></span></div>
                    <span className="dash-bar" aria-hidden><span style={{ width: `${pct}%`, background: m.color }} /></span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <section className="dash-card" aria-labelledby="ses">
          <div className="dash-card-head"><h2 id="ses">Recent sessions</h2></div>
          {sessions === null ? <Skeleton lines={5} /> : sessions.length === 0 ? <p className="muted small">No sessions in this range yet.</p> : (
            <ul className="dash-sessions">
              {[...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 5).map((s) => (
                <li key={s.id} className="fx-row">
                  <span><strong>{s.activity ?? 'Playing'}</strong><span className="muted small">{when(s.startedAt)} · {hours(s.minutes)}</span></span>
                  <span className="muted mono">{s.coinsPerHour === null ? '' : `${coins(s.coinsPerHour)}/h`}</span>
                  <span className={`mono ${(s.coins ?? 0) >= 0 ? 'up' : 'down'}`}>{s.coins === null ? '—' : `${s.coins >= 0 ? '+' : ''}${coins(s.coins)}`}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="dash-two">
        <section className="dash-card" aria-labelledby="drp">
          <h2 id="drp">Best drops</h2>
          {drops.length === 0 ? <p className="muted small">Rare drops show up here as you get them.</p> : (
            <div className="dash-drops">
              {drops.slice(0, 3).map((d, i) => (
                <div key={`${d.at}-${i}`}>
                  <span className="dash-drop-sw" style={{ background: PALETTE[i] }} aria-hidden />
                  <strong>{d.itemName ?? d.type}</strong>
                  <span className="muted small">{when(d.at)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="dash-card" aria-labelledby="al">
          <div className="dash-card-head"><h2 id="al">Price alerts</h2><span className="muted small">{free ? `${Math.min(alerts.length, 1)} of 1 on Free` : `${alerts.length} active`}</span></div>
          {alerts.length === 0 && <p className="muted small">No alerts yet.</p>}
          <ul className="dash-alerts">
            {(free ? alerts.slice(0, 1) : alerts).map((a) => (
              <li key={a.id} className="fx-row"><span>{a.productId.replace(/_/g, ' ').toLowerCase()}</span><span className="muted mono">{a.op ?? ''} {a.threshold === null ? '' : coins(a.threshold)}</span></li>
            ))}
          </ul>
          {free && alerts.length >= 1 ? <Link href="/upgrade" className="gold-text dash-more">More alerts with Pro</Link> : <Link href="/settings#preferences" className="accent-text dash-more">+ New alert</Link>}
        </section>
      </div>
    </main>
  );
}

function Kpi({ label, value, sub, good }: { label: string; value: string; sub: string; good?: boolean }) {
  return (
    <div className="dash-kpi">
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
      <span className={`small ${good ? 'up' : 'muted'}`}>{sub}</span>
    </div>
  );
}

function Gate({ title, text, cta }: { title: string; text: string; cta: string }) {
  return (
    <div className="ui-gate">
      <div>
        <strong>{title}</strong>
        <span>{text}</span>
        <Link href="/upgrade">{cta}</Link>
      </div>
    </div>
  );
}

function ScopeSwitcher({ accounts, profiles, current, onAccount, onProfile }: {
  accounts: { uuid: string; username: string | null; current: boolean }[];
  profiles: Profile[];
  current: { kind: string; name: string };
  onAccount: (uuid: string) => Promise<void>;
  onProfile: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const solo = profiles.filter((p) => !p.coop);
  const coops = profiles.filter((p) => p.coop);
  return (
    <div className="scope" ref={root}>
      <button type="button" className={`scope-btn ${open ? 'on' : ''}`} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        <span className="scope-sw" aria-hidden />
        <span className="scope-text"><span>{current.kind}</span><strong>{current.name}</strong></span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="scope-menu fx-in" role="menu">
          {accounts.length > 0 && <span className="scope-label">ACCOUNTS</span>}
          {accounts.map((a) => (
            <button key={a.uuid} type="button" role="menuitemradio" aria-checked={a.current} className="fx-row" onClick={() => void onAccount(a.uuid).then(() => setOpen(false))}>
              <span className="scope-sw acct" aria-hidden />
              <span className="grow">{a.username ?? a.uuid.slice(0, 8)}</span>
              {a.current && <span className="muted small">current</span>}
            </button>
          ))}
          {solo.length > 1 && <span className="scope-label">PROFILES</span>}
          {solo.length > 1 && solo.map((p) => (
            <button key={p.id} type="button" role="menuitemradio" aria-checked={false} className="fx-row" onClick={() => (onProfile(p.id), setOpen(false))}>
              <span className="scope-sw" aria-hidden />
              <span className="grow">{p.name ?? 'Profile'}</span>
            </button>
          ))}
          {coops.length > 0 && <span className="scope-label">CO-OP</span>}
          {coops.map((p) => (
            <button key={p.id} type="button" role="menuitemradio" aria-checked={false} className="fx-row" onClick={() => (onProfile(p.id), setOpen(false))}>
              <span className="scope-sw coop" aria-hidden />
              <span className="grow">{p.name ?? 'Co-op'}</span>
              <span className="muted small">{p.members.length} members</span>
            </button>
          ))}
          <span className="scope-label">GROUPS AND GUILD</span>
          <Link href="/groups" className="fx-row scope-link">Groups</Link>
          <Link href="/guild" className="fx-row scope-link">Guild</Link>
        </div>
      )}
    </div>
  );
}

function DeepDive({ tier, view, setView, sessions, methods, days }: {
  days: number;
  tier: 'free' | 'pro' | 'max';
  view: 'rates' | 'heat' | 'compare' | 'items';
  setView: (v: 'rates' | 'heat' | 'compare' | 'items') => void;
  sessions: Session[];
  methods: { name: string; color: string }[];
}) {
  const TABS = [
    { key: 'rates', label: 'Coins/h by method', need: 'pro' },
    { key: 'heat', label: 'When you earn', need: 'pro' },
    { key: 'compare', label: 'Compare', need: 'max' },
    { key: 'items', label: 'Flips and items', need: 'max' },
  ] as const;
  const need = TABS.find((t) => t.key === view)!.need;
  const gated = need === 'max' ? tier !== 'max' : tier === 'free';

  const rateSeries = useMemo<StepSeries[]>(() => {
    // Each method's coins per hour, one step per day it was played
    return methods.slice(0, 5).map((m) => {
      const byDay = new Map<number, { c: number; min: number }>();
      for (const s of sessions) {
        if ((s.activity ?? 'Other') !== m.name) continue;
        const d = new Date(s.startedAt);
        d.setHours(0, 0, 0, 0);
        const e = byDay.get(d.getTime()) ?? { c: 0, min: 0 };
        e.c += s.coins ?? 0;
        e.min += s.minutes;
        byDay.set(d.getTime(), e);
      }
      const points = [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([t, e]) => ({ t, v: e.min ? (e.c / e.min) * 60 : null }));
      return { name: m.name, color: m.color, points };
    }).filter((s) => s.points.length);
  }, [sessions, methods]);

  const heat = useMemo(() => {
    const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ c: 0, min: 0 })));
    for (const s of sessions) {
      const d = new Date(s.startedAt);
      const cell = grid[(d.getDay() + 6) % 7]![d.getHours()]!;
      cell.c += s.coins ?? 0;
      cell.min += s.minutes;
    }
    const rates = grid.flat().map((c) => (c.min ? (c.c / c.min) * 60 : 0));
    const max = Math.max(1, ...rates);
    let best = { d: 0, h: 0, r: 0 };
    grid.forEach((row, d) => row.forEach((c, h) => { const r = c.min ? (c.c / c.min) * 60 : 0; if (r > best.r) best = { d, h, r }; }));
    return { grid, max, best };
  }, [sessions]);

  return (
    <section className="dash-card" aria-labelledby="deep">
      <div className="dash-card-head wrap-row">
        <h2 id="deep">Deep dive</h2>
        <div role="tablist" aria-label="Deep dive views" className="ui-pills">
          {TABS.map((t) => {
            const locked = t.need === 'max' ? tier !== 'max' : tier === 'free';
            return (
              <button key={t.key} type="button" role="tab" aria-selected={view === t.key} aria-pressed={view === t.key} onClick={() => setView(t.key)}>
                {t.label}
                {locked && <span className="dash-pro">{t.need.toUpperCase()}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="dash-plot">
        <div className={gated ? 'dash-dim' : ''}>
          {view === 'rates' && (rateSeries.length ? (
            <>
              <StepChart series={rateSeries} label="Coins per hour by method" format={(v) => `${coins(v)}/h`} formatTime={(t) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} />
              <div className="dash-legend">
                {rateSeries.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name} <b>{coins(s.points.at(-1)?.v ?? 0)}/h</b></span>)}
              </div>
            </>
          ) : <p className="muted small dash-none">Tag a few sessions with what you were doing and your rates show here.</p>)}
          {view === 'heat' && (
            <>
              <div className="dash-heat" role="img" aria-label="Coins per hour by day and hour">
                {heat.grid.map((row, d) => (
                  <div key={d} className="dash-heat-row">
                    <span className="muted small">{DAYS[d]}</span>
                    {row.map((c, h) => {
                      const r = c.min ? (c.c / c.min) * 60 : 0;
                      return <span key={h} title={`${DAYS[d]} ${String(h).padStart(2, '0')}:00 · ${coins(r)}/h`} style={{ background: `color-mix(in srgb, var(--accent) ${Math.round((r / heat.max) * 100)}%, var(--raised))` }} />;
                    })}
                  </div>
                ))}
              </div>
              {heat.best.r > 0 && <span className="muted small">Your best hour: {DAYS[heat.best.d]}, {String(heat.best.h).padStart(2, '0')}:00 · {coins(heat.best.r)}/h</span>}
            </>
          )}
          {view === 'compare' && (gated ? <p className="muted small dash-none">Put yourself next to anyone in your groups.</p> : <CompareView days={days} />)}
          {view === 'items' && <p className="muted small dash-none">Flip and item profits need the next mod update, which reports your bazaar and auction trades. They show here once it’s out.</p>}
        </div>
        {gated && (
          need === 'max'
            ? <Gate title="Compare and item data come with Max" text="Put yourself next to anyone in your groups, and see what your flips really make." cta={tier === 'pro' ? 'Upgrade to Max' : 'See Max'} />
            : <Gate title="Deeper charts come with Pro" text="See your rate per method over time, and the hours you earn the most." cta="See Pro" />
        )}
      </div>
    </section>
  );
}

/** Max: your coins earned next to a group member's, summed day by day (step lines, like every chart) */
function CompareView({ days }: { days: number }) {
  const span: 7 | 30 | 365 = days <= 7 ? 7 : days <= 30 ? 30 : 365;
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [gid, setGid] = useState<string | null>(null);
  const [people, setPeople] = useState<BoardRow[] | null>(null);
  const [uuid, setUuid] = useState<string | null>(null);
  const [data, setData] = useState<Compare | null | 'none'>(null);

  useEffect(() => {
    void groupsApi.list().then((r) => {
      setGroups(r?.groups ?? []);
      setGid(r?.groups[0]?.id ?? null);
    });
  }, []);
  useEffect(() => {
    if (!gid) return;
    setPeople(null);
    void groupsApi.board(gid, 'week').then((r) => {
      const list = (r?.rows ?? []).filter((x) => x.tracked && !x.isYou);
      setPeople(list);
      setUuid((u) => (list.some((x) => x.uuid === u) ? u : (list[0]?.uuid ?? null)));
    });
  }, [gid]);
  useEffect(() => {
    if (!gid || !uuid) return;
    setData(null);
    void groupsApi.compare(gid, uuid, span).then((r) => setData(r ?? 'none'));
  }, [gid, uuid, span]);

  if (groups === null) return <Skeleton chart />;
  if (!groups.length) return <p className="muted small dash-none">Join or make a group, then compare yourself with anyone in it. <Link href="/groups">Groups</Link></p>;
  const cumulative = (pts: { day: string; gain: number }[]) => {
    let sum = 0;
    return pts.map((p) => ({ t: new Date(`${p.day}T00:00:00Z`).getTime(), v: (sum += p.gain) }));
  };
  const series: StepSeries[] = data && data !== 'none'
    ? [
        { name: data.you.username ?? 'You', color: 'var(--accent)', points: cumulative(data.you.points) },
        { name: data.them.username ?? 'Them', color: '#2bb3ff', points: cumulative(data.them.points) },
      ]
    : [];
  return (
    <div className="dash-compare">
      <div className="ui-row">
        {groups.length > 1 && (
          <select className="ui-select" aria-label="Group" value={gid ?? ''} onChange={(e) => setGid(e.target.value)}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
        {people && people.length > 0 && (
          <select className="ui-select" aria-label="Compare with" value={uuid ?? ''} onChange={(e) => setUuid(e.target.value)}>
            {people.map((p) => <option key={p.uuid} value={p.uuid}>{p.username}</option>)}
          </select>
        )}
      </div>
      {people && !people.length ? (
        <p className="muted small dash-none">Nobody in this group shares their numbers yet. Members turn on leaderboards in Settings.</p>
      ) : data === null ? (
        <Skeleton chart />
      ) : data === 'none' ? (
        <p className="muted small dash-none">Couldn’t load that comparison. Try again in a minute.</p>
      ) : (
        <>
          <StepChart series={series} label="Coins earned, you and them" format={(v) => coins(v)} formatTime={(t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} fromZero />
          <div className="dash-legend">
            {series.map((x) => <span key={x.name}><i style={{ background: x.color }} />{x.name} <b>{coins(x.points.at(-1)?.v ?? 0)}</b></span>)}
          </div>
        </>
      )}
    </div>
  );
}
