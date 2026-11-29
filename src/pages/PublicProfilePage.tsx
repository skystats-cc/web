import { useEffect, useState } from 'react';
import { Skeleton } from '../components/Skeleton';
import { api } from '../lib/api';
import { coins } from '../lib/format';
import { Link } from '../lib/router';
import { Button, StepChart, copyText, useDone } from '../ui';

type Player = Awaited<ReturnType<typeof api.players.get>>;

/** /p/:name: what a player chose to share. 404 unless they turned on a public profile. */
export function PublicProfilePage({ name }: { name: string }) {
  const [p, setP] = useState<Player | null | 'missing'>(null);
  const [copied, flash] = useDone();

  useEffect(() => {
    document.title = `${name} · SkyStats`;
    setP(null);
    api.players.get(name).then(setP).catch(() => setP('missing'));
  }, [name]);

  if (p === null) return <main className="wrap"><Skeleton /></main>;
  if (p === 'missing')
    return (
      <main className="wrap prof">
        <h1 className="page-title">{name}</h1>
        <p className="muted">This profile is private or doesn’t exist. Players choose to share theirs in Settings.</p>
        <Button variant="secondary" href="/">Home</Button>
      </main>
    );

  const sel = p.profiles[0];
  const week = (sel?.week ?? []).filter((d) => d.total !== null).map((d) => ({ t: new Date(`${d.day}T00:00:00Z`).getTime(), v: d.total }));
  return (
    <main className="wrap prof">
      <header className="prof-head">
        <img className="prof-pub-head" src={`https://mc-heads.net/avatar/${p.uuid}/72`} alt="" width={72} height={72} />
        <div className="grow">
          <h1>{p.username}</h1>
          <span className="muted">
            {p.usesMod ? 'Tracks with the SkyStats mod' : 'On SkyStats'}
            {p.badges.map((b) => <span key={b.key}> · <span className={/pro|max/i.test(b.key) ? 'gold-text plan-name' : ''}>{b.name}</span></span>)}
          </span>
        </div>
        <Button variant="secondary" className={copied ? 'fx-done fx-pop' : ''} onClick={() => void copyText(window.location.href).then(flash)}>
          {copied ? 'Copied ✓' : 'Share'}
        </Button>
      </header>
      <div className="dash-kpis">
        <div className="dash-kpi"><span className="muted small">Profile</span><strong>{sel?.name ?? '—'}</strong></div>
        <div className="dash-kpi"><span className="muted small">SkyBlock level</span><strong>{sel?.skyblockLevel ?? '—'}</strong></div>
        <div className="dash-kpi"><span className="muted small">Coins</span><strong>{sel?.total != null ? coins(sel.total) : week.length ? coins(week.at(-1)!.v) : 'Hidden'}</strong></div>
      </div>
      {week.length > 1 && (
        <section className="dash-card" aria-labelledby="pub-week">
          <h2 id="pub-week">Last 7 days</h2>
          <StepChart series={[{ name: 'Coins', color: 'var(--accent)', points: week }]} label={`${p.username}'s coins over the last 7 days`} format={(v) => coins(v)} formatTime={(t) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })} />
        </section>
      )}
      {p.profiles.length > 1 && (
        <section className="dash-card" aria-labelledby="pub-profiles">
          <h2 id="pub-profiles">Profiles</h2>
          <ul className="prof-pub-list">
            {p.profiles.map((x) => (
              <li key={x.id}><strong>{x.name ?? 'Profile'}</strong><span className="muted small">{x.gameMode === 'normal' ? 'Classic' : x.gameMode} · level {x.skyblockLevel ?? '?'}</span><span className="mono">{x.total == null ? '—' : coins(x.total)}</span></li>
            ))}
          </ul>
        </section>
      )}
      <p className="muted small">Track your own coins: <Link href="/link">link your account</Link>.</p>
    </main>
  );
}
