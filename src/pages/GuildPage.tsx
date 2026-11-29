import { useEffect, useState } from 'react';
import { SignInGate } from '../components/SignInGate';
import { Skeleton } from '../components/Skeleton';
import { useAccountTheme } from '../lib/accountTheme';
import { api } from '../lib/api';
import { coins } from '../lib/format';
import { gbp, PRICES } from '../lib/pricing';
import { useSession } from '../lib/session';
import { guildApi, type Guild } from '../lib/social2';
import { Button, Pills, copyText, useDone, useToast } from '../ui';
import { Board } from './GroupsPage';

type Period = '7' | '30' | '365';

/**
 * /guild: your Hypixel guild. Three states: unlocked by the Guild Master's Max (while it lasts),
 * a lifetime unlock (£24.99, tied to the Hypixel guild ID), or locked, where the GM sees how to unlock.
 */
export function GuildPage() {
  const { account, loading } = useSession();
  const { tier } = useAccountTheme();
  const [period, setPeriod] = useState<Period>('7');
  const [g, setG] = useState<Guild | null | 'none'>(null);
  const [copied, flash] = useDone();
  const [busy, setBusy] = useState(false);

  const toast = useToast();
  useEffect(() => {
    // Back from Stripe: the webhook can land a moment after the redirect
    if (new URLSearchParams(window.location.search).get('unlock') !== 'success') return;
    window.history.replaceState(null, '', '/guild');
    toast('Thanks! Your guild is unlocked for every member.');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!account) return;
    setG(null);
    void guildApi.mine(Number(period)).then((r) => setG(r ?? 'none'));
  }, [account?.uuid, period]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <main className="wrap"><Skeleton /></main>;
  if (!account) return <SignInGate title="Guild" text="Sign in to see your guild." />;
  if (g === null) return <main className="wrap guild"><Skeleton chart /></main>;
  if (g === 'none')
    return (
      <main className="wrap guild">
        <h1 className="page-title">Guild</h1>
        <p className="muted">No guild found for {account.username}, or it couldn’t be looked up just now. Join a Hypixel guild and it shows up here.</p>
      </main>
    );

  const locked = g.state === 'locked';
  const badge = g.state === 'max' ? `Unlocked by ${g.unlockedBy ?? g.guildMaster}’s Max` : g.state === 'lifetime' ? 'Lifetime' : 'Locked';
  const pct = g.members ? Math.round((g.tracked / g.members) * 100) : 0;
  const unlock = async () => {
    setBusy(true);
    const r = await guildApi.unlockCheckout(g.id);
    if (r?.url) window.location.href = r.url;
    else setBusy(false);
  };
  const label = period === '7' ? '7d' : period === '30' ? '30d' : 'all time';

  return (
    <main className="wrap guild">
      <header className="coop-head">
        <div className="guild-title">
          {g.tag && <span className="guild-tag">[{g.tag}]</span>}
          <div>
            <h1>{g.name}</h1>
            <span className="muted small">
              Guild Master {g.guildMaster} · {g.members} members <span className={`guild-badge ${locked ? '' : 'gold'}`}>{badge}</span>
            </span>
          </div>
        </div>
        <Pills label="Period" value={period} onChange={setPeriod} options={[{ key: '7', label: '7D' }, { key: '30', label: '30D' }, { key: '365', label: 'All' }]} />
      </header>

      {locked && (
        <section className="guild-lock">
          <div>
            <strong>This guild’s dashboard is locked</strong>
            <span className="muted small">
              {g.youAreGuildMaster
                ? 'You’re the Guild Master. Unlock it once, or get Max, and every member sees it free.'
                : `Ask ${g.guildMaster} (Guild Master) to unlock it. Once they do, every member sees it free.`}
            </span>
          </div>
          {g.youAreGuildMaster && (
            <div className="ui-row">
              <Button variant="gold" disabled={busy} onClick={() => void unlock()}>{busy ? 'Opening checkout…' : `Unlock for ${gbp(PRICES.guildLifetime)}`}</Button>
              {tier !== 'max' && <Button variant="secondary" onClick={() => void api.billing.checkout('max', 'month').then((r) => (window.location.href = r.url)).catch(() => {})}>Or get Max</Button>}
            </div>
          )}
        </section>
      )}

      <div className={`guild-body ${locked ? 'dash-dim' : ''}`}>
        <section className="dash-card guild-tracked">
          <div className="grow">
            <span><strong>{g.tracked} of {g.members} members tracked</strong><span className="muted small"> · history only comes from members who run the mod</span></span>
            <span className="dash-bar" aria-hidden><span style={{ width: `${pct}%`, background: 'var(--accent)' }} /></span>
          </div>
          {g.inviteUrl && (
            <Button variant="secondary" className={copied ? 'fx-done fx-pop' : ''} onClick={() => void copyText(g.inviteUrl!).then(flash)}>
              {copied ? 'Copied ✓' : 'Copy invite to install'}
            </Button>
          )}
        </section>
        <div className="dash-kpis">
          <div className="dash-kpi"><span className="muted small">Tracked members earned, {label}</span><strong>{coins(g.earned)}</strong></div>
          <div className="dash-kpi"><span className="muted small">Top method</span><strong>{g.topMethod ?? '—'}</strong></div>
          <div className="dash-kpi"><span className="muted small">Active today</span><strong>{g.activeToday}</strong></div>
        </div>
        <section className="dash-card" aria-labelledby="gm">
          <h2 id="gm">Members this {period === '7' ? 'week' : period === '30' ? 'month' : 'year'}</h2>
          <Board rows={g.rows} />
        </section>
      </div>
    </main>
  );
}
