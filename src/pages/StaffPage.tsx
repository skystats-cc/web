import { SkystatsApiError } from '@skystats/api-client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { coins } from '../lib/format';
import { Link, useQueryParam } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { ServerTab } from './staff/ServerTab';

type Row = Record<string, unknown>;
const TABS = ['overview', 'server', 'users', 'announcements', 'database', 'flags'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { overview: 'Overview', server: 'Server', users: 'Players', announcements: 'Announcements', database: 'Database', flags: 'Flags & jobs' };

const when = (v: unknown) => (v ? new Date(String(v)).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const errText = (e: unknown) => (e instanceof SkystatsApiError ? e.message : 'Something went wrong');

/** Staff panel. Shown only to the Discord staff role; the server re-checks it on every call. */
export function StaffPage() {
  const { account, loading } = useSession();
  const staff = useIsStaff();
  const [checked, setChecked] = useState(false);
  const [tab, setTab] = useQueryParam<Tab>('tab', TABS, 'overview');
  useEffect(() => {
    if (!loading && account) {
      const t = setTimeout(() => setChecked(true), 1500);
      return () => clearTimeout(t);
    }
    if (!loading) setChecked(true);
  }, [loading, account]);

  if (!staff) {
    return (
      <main className="wrap narrow">
        {checked && (
          <section className="card center">
            <h2>Page not found</h2>
            <Link href="/" className="button">Home</Link>
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="wrap staff">
      <h1 className="page-title">Staff panel</h1>
      <p className="muted small">Everything you open or change here is logged with your name. Only look at a player&rsquo;s data for a support or safety reason.</p>
      <div className="segmented tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'server' && <ServerTab />}
      {tab === 'users' && <Players />}
      {tab === 'announcements' && <Announcements />}
      {tab === 'database' && <Database />}
      {tab === 'flags' && <FlagsAndJobs />}
    </main>
  );
}

// ------------------------------------------------------------------ overview
function Overview() {
  const [d, setD] = useState<Row | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => void api.staff.overview().then(setD).catch((e) => setErr(errText(e))), []);
  if (err) return <p className="error">{err}</p>;
  if (!d) return <p className="muted">Loading…</p>;
  const counts = (d.counts ?? {}) as Record<string, number>;
  const plans = (d.plans ?? []) as { tier: string; status: string; n: number }[];
  const late = (d.lateJobs ?? []) as string[];
  const dq = (d.dataQuality ?? {}) as Record<string, number | null>;
  const LABEL: Record<string, string> = { accounts: 'Accounts', newThisWeek: 'New this week', modActiveWeek: 'Mod active (7 days)', discordLinked: 'Discord linked', pendingSignups: 'Unfinished Discord sign-ups', banned: 'Suspended' };
  return (
    <>
      <div className="grid stats">
        {Object.entries(LABEL).map(([k, label]) => (
          <div key={k} className="card stat">
            <span className="muted small">{label}</span>
            <strong>{(counts[k] ?? 0).toLocaleString('en-GB')}</strong>
          </div>
        ))}
      </div>
      <section className="card">
        <h2>Plans</h2>
        {plans.length === 0 ? <p className="muted">No paid or comped plans yet.</p> : (
          <ul className="list">{plans.map((p) => <li key={`${p.tier}-${p.status}`}><span>{p.tier} · {p.status}</span><strong className="right">{p.n}</strong></li>)}</ul>
        )}
      </section>
      <section className="card">
        <h2>Health</h2>
        <ul className="list">
          <li><span>Late jobs</span><span className="right">{late.length ? late.join(', ') : 'none'}</span></li>
          {Object.entries(dq).map(([k, v]) => <li key={k}><span>{k}</span><span className="right">{v ?? '—'}</span></li>)}
        </ul>
      </section>
    </>
  );
}

// ------------------------------------------------------------------ players
function Players() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<Row[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function search(ev?: FormEvent) {
    ev?.preventDefault();
    setErr(null);
    try {
      setUsers((await api.staff.searchUsers(q.trim())).users as Row[]);
    } catch (e) {
      setErr(errText(e));
    }
  }
  return (
    <>
      <form className="row" onSubmit={(e) => void search(e)}>
        <label className="grow">
          <span className="sr-only">Search players</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Minecraft name, UUID, Discord name or Discord id" />
        </label>
        <button type="submit" disabled={q.trim().length < 2}>Search</button>
      </form>
      {err && <p className="error">{err}</p>}
      {users && (
        <section className="card table-wrap">
          <table className="data">
            <thead><tr><th>Player</th><th>Discord</th><th>Plan</th><th>Joined</th><th>Mod seen</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={String(u.accountId)}>
                  <td>{String(u.username)} {u.bannedAt ? <span className="badge">suspended</span> : null}</td>
                  <td>{u.discordUsername ? String(u.discordUsername) : '—'}</td>
                  <td>{String(u.tier)}{u.status !== 'none' ? ` · ${String(u.status)}` : ''}</td>
                  <td>{when(u.createdAt)}</td>
                  <td>{when(u.modLastSeenAt)}</td>
                  <td><button className="ghost tiny" onClick={() => setOpen(String(u.accountId))}>Open</button></td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={6} className="muted">No matches</td></tr>}
            </tbody>
          </table>
        </section>
      )}
      {open && <PlayerDetail accountId={open} onClose={() => setOpen(null)} onChanged={() => void search()} />}
    </>
  );
}

function PlayerDetail({ accountId, onClose, onChanged }: { accountId: string; onClose: () => void; onChanged: () => void }) {
  const { account } = useSession();
  const [u, setU] = useState<Row | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [days, setDays] = useState(30);
  const [reason, setReason] = useState('');
  const load = useCallback(() => api.staff.user(accountId).then(setU).catch((e) => setMsg(errText(e))), [accountId]);
  useEffect(() => void load(), [load]);

  async function act(f: () => Promise<unknown>, done: string) {
    setMsg(null);
    try {
      await f();
      setMsg(done);
      await load();
      onChanged();
    } catch (e) {
      setMsg(errText(e));
    }
  }
  if (!u) return <section className="card"><p className="muted">{msg ?? 'Loading…'}</p></section>;
  const plan = (u.plan ?? {}) as Row;
  const history = (u.history ?? []) as Row[];
  const banned = Boolean(u.bannedAt);
  const self = account && u.uuid === account.uuid;
  return (
    <section className="card staff-detail">
      <div className="card-head">
        <h2>{String(u.username)}</h2>
        <button className="ghost tiny" onClick={onClose}>Close</button>
      </div>
      <ul className="list">
        <li><span>Minecraft UUID</span><code className="right">{String(u.uuid)}</code></li>
        <li><span>Discord</span><span className="right">{u.discordUsername ? `${String(u.discordUsername)} (${String(u.discordId)})` : 'not linked'}</span></li>
        <li><span>Plan</span><span className="right">{String(plan.tier)} · {String(plan.status)}{plan.currentPeriodEnd ? ` until ${when(plan.currentPeriodEnd)}` : ''}{plan.viaStripe ? ' · Stripe' : ''}</span></li>
        <li><span>Joined / last sign-in</span><span className="right">{when(u.createdAt)} / {when(u.lastLoginAt)}</span></li>
        <li><span>Mod</span><span className="right">{u.modVersion ? `${String(u.modVersion)}, seen ${when(u.modLastSeenAt)}` : 'never'}</span></li>
        <li><span>Tracking / public profile / leaderboards</span><span className="right">{[u.trackingEnabled, u.profilePublic, u.showOnLeaderboards].map((v) => (v ? 'on' : 'off')).join(' / ')}</span></li>
        <li><span>Snapshots / sessions</span><span className="right">{coins(Number(u.snapshots))} / {coins(Number(u.sessions))}</span></li>
      </ul>

      <h3>Membership</h3>
      {plan.viaStripe ? (
        <p className="muted small">This player pays through Stripe. Change, cancel or refund it in the Stripe dashboard.</p>
      ) : (
        <div className="row wrap-row">
          <label>
            Days <input type="number" min={1} max={366} value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ width: 80 }} />
          </label>
          <button onClick={() => void act(() => api.staff.setMembership(accountId, 'pro', days), `Gave Pro for ${days} days`)}>Give Pro</button>
          <button onClick={() => void act(() => api.staff.setMembership(accountId, 'max', days), `Gave Max for ${days} days`)}>Give Max</button>
          <button className="ghost" onClick={() => void act(() => api.staff.setMembership(accountId, 'free'), 'Plan removed')}>Take away</button>
        </div>
      )}

      <h3>{banned ? 'Suspended' : 'Suspend'}</h3>
      {self ? (
        <p className="muted small">That&rsquo;s you.</p>
      ) : (
        <div className="row wrap-row">
          <label className="grow">
            <span className="sr-only">Reason</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (kept in the audit log)" maxLength={200} />
          </label>
          <button
            className={banned ? '' : 'danger'}
            disabled={reason.trim().length < 3}
            onClick={() => void act(() => api.staff.setBan(accountId, !banned, reason.trim()), banned ? 'Suspension lifted' : 'Suspended and signed out everywhere')}
          >
            {banned ? 'Lift suspension' : 'Suspend'}
          </button>
        </div>
      )}
      {msg && <p className="notice small" role="status">{msg}</p>}

      <h3>History</h3>
      <ul className="list small">
        {history.map((h, i) => (
          <li key={i}><span>{when(h.at)} · {String(h.actor)} · {String(h.action)}</span></li>
        ))}
        {history.length === 0 && <li className="muted">Nothing yet</li>}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------ announcements
function Announcements() {
  const [list, setList] = useState<Row[]>([]);
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState<'info' | 'warning' | 'critical'>('info');
  const [hours, setHours] = useState<string>('24');
  const [err, setErr] = useState<string | null>(null);
  const load = () => api.staff.announcements().then((r) => setList((r as { announcements: Row[] }).announcements)).catch((e) => setErr(errText(e)));
  useEffect(() => void load(), []);
  const now = Date.now();
  const live = (a: Row) => !a.endsAt || new Date(String(a.endsAt)).getTime() > now;
  async function post(ev: FormEvent) {
    ev.preventDefault();
    setErr(null);
    try {
      await api.staff.announce(message.trim(), level, hours ? Number(hours) : null);
      setMessage('');
      await load();
    } catch (e) {
      setErr(errText(e));
    }
  }
  return (
    <>
      <section className="card">
        <h2>New announcement</h2>
        <p className="muted small">Shown to everyone as a banner at the top of the site. Critical ones can&rsquo;t be dismissed.</p>
        <form onSubmit={(e) => void post(e)}>
          <label className="grow">
            <span className="sr-only">Message</span>
            <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Maintenance tonight 22:00–22:30 UK time" maxLength={300} style={{ width: '100%' }} />
          </label>
          <div className="row wrap-row" style={{ marginTop: 10 }}>
            <select value={level} onChange={(e) => setLevel(e.target.value as typeof level)} aria-label="Level">
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
            <select value={hours} onChange={(e) => setHours(e.target.value)} aria-label="Ends after">
              <option value="1">1 hour</option>
              <option value="6">6 hours</option>
              <option value="24">1 day</option>
              <option value="168">1 week</option>
              <option value="">Until I end it</option>
            </select>
            <button type="submit" disabled={message.trim().length < 3}>Post</button>
          </div>
        </form>
        {err && <p className="error">{err}</p>}
      </section>
      <section className="card">
        <h2>Recent</h2>
        <ul className="list">
          {list.map((a) => (
            <li key={String(a.id)}>
              <span>
                <span className={`badge level-${String(a.level)}`}>{String(a.level)}</span> {String(a.message)}
                <span className="muted small"> · {when(a.startsAt)}{a.endsAt ? ` → ${when(a.endsAt)}` : ' → until ended'}</span>
              </span>
              {live(a) && <button className="ghost tiny right" onClick={() => void api.staff.endAnnouncement(String(a.id)).then(load)}>End now</button>}
            </li>
          ))}
          {list.length === 0 && <li className="muted">None yet</li>}
        </ul>
      </section>
    </>
  );
}

// ------------------------------------------------------------------ database
interface Col { name: string; type: string; masked: boolean }
function Database() {
  const [tables, setTables] = useState<{ name: string; rowsEstimate: number; columns: Col[] }[]>([]);
  const [table, setTable] = useState('');
  const [page, setPage] = useState<{ columns: Col[]; rows: Row[]; orderBy: string } | null>(null);
  const [offset, setOffset] = useState(0);
  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [desc, setDesc] = useState(true);
  const [column, setColumn] = useState('');
  const [value, setValue] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const LIMIT = 50;

  useEffect(() => void api.staff.tables().then((r) => setTables((r as { tables: typeof tables }).tables)).catch((e) => setErr(errText(e))), []);
  const load = useCallback(async () => {
    if (!table) return;
    setErr(null);
    try {
      const r = await api.staff.rows(table, { limit: LIMIT, offset, orderBy, desc: desc ? 'true' : 'false', ...(column && value ? { column, value } : {}) });
      setPage(r as typeof page);
    } catch (e) {
      setErr(errText(e));
    }
  }, [table, offset, orderBy, desc]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void load(), [load]);

  const cell = (v: unknown) => {
    if (v === null || v === undefined) return <span className="muted">null</span>;
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return <span title={s.length > 60 ? s : undefined}>{s.length > 60 ? `${s.slice(0, 60)}…` : s}</span>;
  };
  return (
    <>
      <p className="muted small">Read-only. Login sessions aren&rsquo;t listed, and hashes, secrets and tokens show as •••. For anything else use the <code>sql</code> tool on the laptop.</p>
      <div className="row wrap-row">
        <select value={table} onChange={(e) => (setTable(e.target.value), setOffset(0), setOrderBy(undefined), setColumn(''), setValue(''))} aria-label="Table">
          <option value="">Pick a table…</option>
          {tables.map((t) => <option key={t.name} value={t.name}>{t.name} (~{t.rowsEstimate.toLocaleString('en-GB')})</option>)}
        </select>
        {page && (
          <form className="row" onSubmit={(e) => (e.preventDefault(), setOffset(0), void load())}>
            <select value={column} onChange={(e) => setColumn(e.target.value)} aria-label="Filter column">
              <option value="">Filter column…</option>
              {page.columns.filter((c) => !c.masked).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
            <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="equals…" aria-label="Filter value" />
            <button type="submit" className="ghost">Filter</button>
          </form>
        )}
      </div>
      {err && <p className="error">{err}</p>}
      {page && (
        <section className="card table-wrap">
          <table className="data db">
            <thead>
              <tr>
                {page.columns.map((c) => (
                  <th key={c.name}>
                    <button className="th" onClick={() => (c.name === page.orderBy ? setDesc(!desc) : (setOrderBy(c.name), setDesc(true)), setOffset(0))}>
                      {c.name}{c.name === page.orderBy ? (desc ? ' ↓' : ' ↑') : ''}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.rows.map((r, i) => <tr key={i}>{page.columns.map((c) => <td key={c.name}>{cell(r[c.name])}</td>)}</tr>)}
              {page.rows.length === 0 && <tr><td colSpan={page.columns.length} className="muted">No rows</td></tr>}
            </tbody>
          </table>
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
            <button className="ghost tiny" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LIMIT))}>Previous</button>
            <span className="muted small">Rows {offset + 1}–{offset + page.rows.length}</span>
            <button className="ghost tiny" disabled={page.rows.length < LIMIT} onClick={() => setOffset(offset + LIMIT)}>Next</button>
          </div>
        </section>
      )}
    </>
  );
}

// ------------------------------------------------------------------ flags & jobs
function FlagsAndJobs() {
  const [flags, setFlags] = useState<Row[]>([]);
  const [jobs, setJobs] = useState<Row[]>([]);
  const [key, setKey] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const load = () =>
    Promise.all([api.staff.flags(), api.staff.jobs()])
      .then(([f, j]) => (setFlags((f as { flags: Row[] }).flags), setJobs((j as { jobs: Row[] }).jobs)))
      .catch((e) => setErr(errText(e)));
  useEffect(() => void load(), []);
  const set = (k: string, body: Parameters<typeof api.staff.setFlag>[1]) => api.staff.setFlag(k, body).then(load).catch((e) => setErr(errText(e)));
  return (
    <>
      {err && <p className="error">{err}</p>}
      <section className="card">
        <h2>Feature flags</h2>
        <ul className="list">
          {flags.map((f) => (
            <li key={String(f.key)}>
              <span>
                <code>{String(f.key)}</code> <span className="muted small">{f.minTier ? `${String(f.minTier)}+ · ` : ''}{String(f.rolloutPercent)}%</span>
              </span>
              <label className="switch right">
                <input type="checkbox" checked={Boolean(f.enabled)} onChange={(e) => void set(String(f.key), { enabled: e.target.checked, minTier: (f.minTier as 'free' | 'pro' | 'max' | null) ?? null, rolloutPercent: Number(f.rolloutPercent) })} />
                {f.enabled ? 'On' : 'Off'}
              </label>
            </li>
          ))}
          {flags.length === 0 && <li className="muted">No flags yet</li>}
        </ul>
        <form className="row" onSubmit={(e) => (e.preventDefault(), void set(key.trim(), { enabled: false }).then(() => setKey('')))}>
          <label className="grow">
            <span className="sr-only">New flag key</span>
            <input value={key} onChange={(e) => setKey(e.target.value.toLowerCase())} placeholder="new-flag-key" pattern="[a-z0-9.\-]{2,48}" />
          </label>
          <button type="submit" className="ghost" disabled={key.trim().length < 2}>Add (off)</button>
        </form>
      </section>
      <section className="card table-wrap">
        <h2>Jobs</h2>
        <table className="data">
          <thead><tr><th>Job</th><th>Every</th><th>Last OK</th><th>Last error</th></tr></thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={String(j.name)} className={j.late ? 'late' : ''}>
                <td>{String(j.name)} {j.late ? <span className="badge">late</span> : null}</td>
                <td>{j.expectedEveryMinutes ? `${String(j.expectedEveryMinutes)} min` : '—'}</td>
                <td>{when(j.lastOkAt)}</td>
                <td title={j.lastError ? String(j.lastError) : undefined}>{j.lastErrorAt ? when(j.lastErrorAt) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
