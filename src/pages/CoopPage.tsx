import { useEffect, useState } from 'react';
import { SignInGate } from '../components/SignInGate';
import { Skeleton } from '../components/Skeleton';
import { api } from '../lib/api';
import { coins } from '../lib/format';
import { useQueryParam } from '../lib/router';
import { useSession } from '../lib/session';
import { Button, Pills, copyText, useDone } from '../ui';

const COLOURS = ['#2bb3ff', '#ff7a59', '#8b5cf6', '#3ddc97', '#fb7185', '#ffb020'];
type Period = '7' | '30' | '365';
type Coop = Awaited<ReturnType<typeof api.insight.coop>>;

/** /coop: your SkyBlock co-op, who earned what, and the shared bank */
export function CoopPage() {
  const { account, loading } = useSession();
  const [period, setPeriod] = useQueryParam<Period>('days', ['7', '30', '365'], '7');
  const [profiles, setProfiles] = useState<{ id: string; name: string | null; bank: number | null; members: unknown[] }[] | null>(null);
  const [pid, setPid] = useState<string | null>(new URLSearchParams(window.location.search).get('profile'));
  const [data, setData] = useState<Coop | null>(null);
  const [copied, flash] = useDone();

  useEffect(() => {
    if (!account) return;
    api.me.profiles().then((r) => {
      const coops = r.profiles.filter((p) => p.coop);
      setProfiles(coops);
      setPid((p) => (p && coops.some((c) => c.id === p) ? p : (coops.find((c) => r.profiles.find((x) => x.id === c.id)?.selected) ?? coops[0])?.id ?? null));
    }).catch(() => setProfiles([]));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!pid) return;
    setData(null);
    api.insight.coop(pid, Number(period)).then(setData).catch(() => setData(null));
  }, [pid, period]);

  if (loading) return <main className="wrap"><Skeleton /></main>;
  if (!account) return <SignInGate title="Co-op" text="Sign in to see your co-op." />;
  if (profiles && profiles.length === 0)
    return (
      <main className="wrap coop">
        <h1 className="page-title">Co-op</h1>
        <p className="muted">You’re not in a SkyBlock co-op on this account. Co-op profiles show up here on their own.</p>
      </main>
    );

  const profile = profiles?.find((p) => p.id === pid);
  const members = (data?.members ?? []).filter((m) => m.active).sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0));
  const total = members.reduce((a, m) => a + Math.max(0, m.gain ?? 0), 0);
  const onSs = members.filter((m) => m.onSkyStats).length;
  const label = period === '7' ? '7 days' : period === '30' ? '30 days' : 'all time';

  return (
    <main className="wrap coop">
      <header className="coop-head">
        <div>
          <span className="muted small">Co-op profile</span>
          <h1>{profile?.name ?? 'Co-op'}</h1>
          <span className="muted small">{members.length} members · {onSs} on SkyStats</span>
        </div>
        <div className="ui-row">
          {profiles && profiles.length > 1 && (
            <Pills label="Co-op" value={pid ?? ''} onChange={setPid} options={profiles.map((p) => ({ key: p.id, label: p.name ?? 'Co-op' }))} />
          )}
          <Pills label="Period" value={period} onChange={setPeriod} options={[{ key: '7', label: '7D' }, { key: '30', label: '30D' }, { key: '365', label: 'All' }]} />
        </div>
      </header>

      <section className="dash-card">
        <div className="coop-totals">
          <span><span className="muted small">Co-op earned, {label}</span><strong>{data ? coins(total) : '—'}</strong></span>
          <span><span className="muted small">Shared bank</span><strong>{coins(profile?.bank ?? null)}</strong></span>
        </div>
        <div className="coop-share" aria-label="Share of earnings" role="img">
          {members.map((m, i) => (
            <span key={m.uuid} title={`${m.username ?? 'Member'} ${total ? Math.round((Math.max(0, m.gain ?? 0) / total) * 100) : 0}%`} style={{ flexGrow: Math.max(0.001, m.gain ?? 0), background: m.onSkyStats ? COLOURS[i % COLOURS.length] : 'var(--line-strong)' }} />
          ))}
        </div>
      </section>

      <section className="dash-card" aria-labelledby="members">
        <h2 id="members">Members</h2>
        {!data ? <Skeleton lines={4} /> : (
          <ul className="coop-members">
            {members.map((m, i) => {
              const pct = total ? Math.round((Math.max(0, m.gain ?? 0) / total) * 100) : 0;
              const c = m.onSkyStats ? COLOURS[i % COLOURS.length] : 'var(--line-strong)';
              return (
                <li key={m.uuid} className="fx-row">
                  <img src={`https://mc-heads.net/avatar/${m.uuid}/32`} alt="" width={32} height={32} className={m.onSkyStats ? '' : 'off'} />
                  <span className="coop-who">
                    <strong>{m.username ?? m.uuid.slice(0, 8)}</strong>
                    <span className="muted small">
                      {m.isYou ? 'You · ' : ''}{m.onSkyStats ? (m.sharing ? 'On SkyStats' : 'On SkyStats, not sharing') : 'Not on SkyStats'}{m.online ? ' · online' : ''}
                    </span>
                  </span>
                  <span className="dash-bar coop-bar" aria-hidden><span style={{ width: `${pct}%`, background: c }} /></span>
                  <span className="mono">{m.gain === null ? 'hidden' : coins(m.gain)}</span>
                  <span className="muted small coop-pct">{pct}%</span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="coop-foot">
          <span className="muted small">Members not on SkyStats show bank and purse from the Hypixel API only.</span>
          {data?.inviteUrl && (
            <Button variant="secondary" size="sm" className={copied ? 'fx-done fx-pop' : ''} onClick={() => void copyText(data.inviteUrl).then(flash)}>
              {copied ? 'Copied ✓' : 'Invite to SkyStats'}
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
