import { useEffect, useMemo, useState } from 'react';
import { useIdentity } from '../components/Avatar';
import { PlanAvatar } from '../components/ProfileMenu';
import { SignInGate } from '../components/SignInGate';
import { Skeleton } from '../components/Skeleton';
import { useAccountTheme } from '../lib/accountTheme';
import { api } from '../lib/api';
import { coins } from '../lib/format';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';
import { Button, StepChart, copyText, useDone, useToast } from '../ui';

type Tab = 'overview' | 'sessions' | 'drops' | 'achievements';
const ago = (iso: string) => {
  const m = (Date.now() - new Date(iso).getTime()) / 60000;
  if (m < 60) return `${Math.max(1, Math.round(m))}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  if (m < 2880) return 'yesterday';
  return `${Math.round(m / 1440)} days`;
};

/** /profile: you (your Discord identity), your Minecraft accounts, and your numbers at a glance */
export function ProfilePage() {
  const { account, loading } = useSession();
  const me = useIdentity();
  const { tier } = useAccountTheme();
  const [tab, setTab] = useState<Tab>('overview');
  const [accounts, setAccounts] = useState<{ uuid: string; username: string | null; current: boolean }[]>([]);
  const [worth, setWorth] = useState<{ t: number; v: number | null }[] | null>(null);
  const [sessions, setSessions] = useState<{ id: string; startedAt: string; minutes: number; coins: number | null; coinsPerHour: number | null; activity: string | null }[] | null>(null);
  const [drops, setDrops] = useState<{ at: string; itemName: string | null; type: string }[]>([]);
  const [achievements, setAchievements] = useState<{ key: string; name: string; description: string; earnedAt: string | null; earnedPercent?: number }[]>([]);
  const [shared, share] = useDone();
  const toast = useToast();
  // Copies /p/name. That page only works for others once the profile is public, so say so.
  const shareProfile = async () => {
    await copyText(`${window.location.origin}/p/${account!.username}`);
    share();
    const pub = await api.me.privacy().then((p) => p.profilePublic).catch(() => true);
    if (!pub) toast('Link copied. Turn on Public profile in Settings so others can open it.', { tone: 'bad' });
  };

  useEffect(() => {
    document.title = 'Profile · SkyStats';
    if (!account) return;
    api.discord.accounts().then((r) => setAccounts(r.accounts)).catch(() => setAccounts([]));
    api.me.profiles().then((r) => {
      const p = r.profiles.find((x) => x.selected) ?? r.profiles[0];
      if (!p) return setWorth([]);
      return api.me.money(p.id, '30d').then((m) => setWorth(m.points.map((x) => ({ t: new Date(x.t).getTime(), v: x.total ?? null }))));
    }).catch(() => setWorth([]));
    api.insight.sessions(7).then((r) => setSessions(r.sessions)).catch(() => setSessions([]));
    api.insight.drops(30).then((r) => setDrops(r.events)).catch(() => setDrops([]));
    api.social.achievements().then((r) => setAchievements(r.achievements)).catch(() => setAchievements([]));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo(() => {
    const pts = (worth ?? []).filter((p) => p.v !== null);
    const now = pts.at(-1)?.v ?? null;
    const weekAgo = pts.filter((p) => p.t <= Date.now() - 7 * 86_400_000).at(-1)?.v ?? pts[0]?.v ?? null;
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const startToday = pts.filter((p) => p.t <= dayStart.getTime()).at(-1)?.v ?? null;
    const minutes = (sessions ?? []).reduce((a, s) => a + s.minutes, 0);
    const by = new Map<string, { c: number; m: number }>();
    for (const s of sessions ?? []) {
      const e = by.get(s.activity ?? 'Other') ?? { c: 0, m: 0 };
      e.c += s.coins ?? 0;
      e.m += s.minutes;
      by.set(s.activity ?? 'Other', e);
    }
    const best = [...by.entries()].map(([k, e]) => ({ k, r: e.m ? (e.c / e.m) * 60 : 0 })).sort((a, b) => b.r - a.r)[0];
    return [
      { label: 'Net worth', value: coins(now), delta: now !== null && weekAgo ? `${now >= weekAgo ? '+' : ''}${(((now - weekAgo) / Math.max(1, weekAgo)) * 100).toFixed(1)}% this week` : '', up: (now ?? 0) >= (weekAgo ?? 0) },
      { label: 'Earned today', value: now !== null && startToday !== null ? coins(now - startToday) : '—', delta: '', up: true },
      { label: 'Play time, 7d', value: `${Math.round(minutes / 60)}h`, delta: `${(sessions ?? []).length} sessions`, up: false },
      { label: 'Best method', value: best?.k ?? '—', delta: best ? `${coins(best.r)} / hour` : '', up: false },
    ];
  }, [worth, sessions]);

  if (loading) return <main className="wrap"><Skeleton /></main>;
  if (!account || !me) return <SignInGate title="Profile" text="Sign in to see your profile." />;

  return (
    <main className="wrap prof">
      <header className="prof-head">
        <PlanAvatar src={me.image} size={72} round={me.isDiscord} tier={tier} />
        <div className="grow">
          <h1>{me.name}</h1>
          <span className="muted">
            {me.handle}
            {tier !== 'free' && <> · <span className="gold-text plan-name">{tier === 'pro' ? 'Pro' : 'Max'}</span></>}
            {' '}· Joined {new Date(account.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
          </span>
        </div>
        <div className="ui-row">
          <Button variant="secondary" href="/settings#account">Edit profile</Button>
          <Button variant="secondary" className={shared ? 'fx-done fx-pop' : ''} onClick={() => void shareProfile()}>
            {shared ? 'Copied ✓' : 'Share'}
          </Button>
        </div>
      </header>

      <section className="prof-accounts" aria-label="Minecraft accounts">
        {(accounts.length ? accounts : [{ uuid: account.uuid, username: account.username, current: true }]).map((a) => (
          <span key={a.uuid} className="prof-acct">
            <img src={`https://mc-heads.net/avatar/${a.uuid}/20`} alt="" width={20} height={20} />
            {a.username ?? a.uuid.slice(0, 8)}
            {a.current && <span className="muted small">main</span>}
          </span>
        ))}
        <Link href="/link" className="prof-add">+ Link another</Link>
      </section>

      <nav className="prof-tabs ui-pills" aria-label="Profile sections" role="tablist">
        {(['overview', 'sessions', 'drops', 'achievements'] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t[0]!.toUpperCase() + t.slice(1)}
          </button>
        ))}
        <Link href="/dashboard" className="prof-money">Money →</Link>
      </nav>

      {tab === 'overview' && (
        <>
          <div className="dash-kpis">
            {stats.map((s) => (
              <div key={s.label} className="dash-kpi">
                <span className="muted small">{s.label}</span>
                <strong>{s.value}</strong>
                <span className={`small ${s.up && s.delta ? 'up' : 'muted'}`}>{s.delta}</span>
              </div>
            ))}
          </div>
          <div className="prof-two">
            <section className="dash-card">
              <h2>Net worth · 30 days</h2>
              {worth === null ? <div className="sk sk-chart" /> : worth.length < 2 ? <p className="muted small">Not enough history yet.</p> : (
                <StepChart series={[{ name: 'Net worth', color: 'var(--accent)', points: worth }]} height={180} fromZero={false} label="Net worth over 30 days" format={coins} formatTime={(t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} />
              )}
            </section>
            <section className="dash-card">
              <h2>Recent drops</h2>
              <DropList drops={drops.slice(0, 4)} />
            </section>
          </div>
        </>
      )}
      {tab === 'sessions' && (
        <section className="dash-card">
          <h2>Sessions, last 7 days</h2>
          {!sessions?.length ? <p className="muted small">No sessions yet.</p> : (
            <ul className="dash-sessions">
              {sessions.map((s) => (
                <li key={s.id} className="fx-row">
                  <span><strong>{s.activity ?? 'Playing'}</strong><span className="muted small">{ago(s.startedAt)} · {s.minutes}m</span></span>
                  <span className="muted mono">{s.coinsPerHour === null ? '' : `${coins(s.coinsPerHour)}/h`}</span>
                  <span className="mono up">{s.coins === null ? '—' : coins(s.coins)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {tab === 'drops' && <section className="dash-card"><h2>Drops, last 30 days</h2><DropList drops={drops} /></section>}
      {tab === 'achievements' && (
        <section className="dash-card">
          <h2>Achievements</h2>
          <ul className="prof-ach">
            {achievements.map((a) => (
              <li key={a.key} className={a.earnedAt ? '' : 'locked'}>
                <div className="prof-ach-head">
                  <strong>{a.name}</strong>
                  {a.earnedPercent != null && (
                    <span className="prof-ach-pct small" title="Share of SkyStats players who have this">
                      {pct(a.earnedPercent)}
                    </span>
                  )}
                </div>
                <span className="muted small">{a.description}</span>
                {a.earnedAt && <span className="small up">Earned {ago(a.earnedAt)}</span>}
              </li>
            ))}
            {achievements.length === 0 && <li className="muted small">None yet.</li>}
          </ul>
        </section>
      )}
    </main>
  );
}

function DropList({ drops }: { drops: { at: string; itemName: string | null; type: string }[] }) {
  if (!drops.length) return <p className="muted small">Rare drops show up here as you get them.</p>;
  return (
    <ul className="dash-alerts">
      {drops.map((d, i) => (
        <li key={`${d.at}-${i}`} className="fx-row"><span>{d.itemName ?? d.type}</span><span className="muted small">{ago(d.at)}</span></li>
      ))}
    </ul>
  );
}

/** 0 -> "0%", tiny -> "<0.1%", otherwise one decimal place with any trailing .0 dropped */
function pct(p: number) {
  if (p <= 0) return '0%';
  if (p < 0.1) return '<0.1%';
  return `${Number(p.toFixed(1))}%`;
}
