import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { avatarUrl } from '../../lib/format';
import type { Tier } from '../../lib/staff';
import { Badge, Button, Card, ConfirmDialog, Notice } from '../../ui';

interface PlayerRow {
  accountId: string;
  uuid: string;
  username: string;
  createdAt: string;
  bannedAt: string | null;
  modLastSeenAt: string | null;
  tier: Tier;
  status: string;
  discordUsername: string | null;
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const TIERS: { key: Tier; label: string; description: string }[] = [
  { key: 'free', label: 'Free', description: 'Takes away a plan that was given here' },
  { key: 'pro', label: 'Pro', description: 'Pro features and themes' },
  { key: 'max', label: 'Max', description: 'Everything' },
];
const DAYS = [7, 30, 90, 365];
const tierTone = (t: string) => (t === 'max' ? 'accent' : t === 'pro' ? 'brand' : 'neutral') as 'accent' | 'brand' | 'neutral';

/** Pick a plan and how long it lasts, then give it. Paid Stripe plans are refused by the server. */
function PlanDialog({ player, onClose, onDone }: { player: PlayerRow | null; onClose: () => void; onDone: (p: PlayerRow, tier: Tier) => void }) {
  const [tier, setTier] = useState<Tier>('pro');
  const [days, setDays] = useState(30);
  useEffect(() => {
    if (player) {
      setTier(player.tier === 'free' ? 'pro' : player.tier);
      setDays(30);
    }
  }, [player]);
  return (
    <ConfirmDialog
      open={player !== null}
      onClose={onClose}
      title={player ? `Change ${player.username}'s plan` : ''}
      confirmLabel={tier === 'free' ? 'Remove plan' : `Give ${tier === 'pro' ? 'Pro' : 'Max'} for ${days} days`}
      tone={tier === 'free' ? 'danger' : 'default'}
      canConfirm={player !== null && !(tier === 'free' && player.tier === 'free')}
      onConfirm={async () => {
        if (!player) return;
        await api.staff.setMembership(player.accountId, tier, days);
        onDone(player, tier);
      }}
    >
      <fieldset className="ui-choices adm-tiers" aria-label="Plan">
        {TIERS.map((t) => (
          <label key={t.key} className={`ui-choice ${tier === t.key ? 'on' : ''}`}>
            <input type="radio" name="tier" checked={tier === t.key} onChange={() => setTier(t.key)} />
            <span>
              <strong>{t.label}</strong>
              {t.description}
            </span>
          </label>
        ))}
      </fieldset>
      {tier !== 'free' && (
        <div className="adm-days" role="radiogroup" aria-label="How long">
          {DAYS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={days === d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>
              {d === 365 ? '1 year' : `${d} days`}
            </button>
          ))}
        </div>
      )}
      <p className="adm-stat-sub">Given plans end by themselves. Players paying through Stripe are changed in Stripe instead.</p>
    </ConfirmDialog>
  );
}

export function Players() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<PlayerRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<PlayerRow | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (q.trim().length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      const r = (await api.staff.searchUsers(q.trim())) as unknown as { users: PlayerRow[] };
      setRows(r.users);
    } catch (e2) {
      setErr((e2 as Error).message || 'Search failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-players">
      <Card title="Find a player">
        <form className="adm-search" onSubmit={(e) => void search(e)} role="search">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Minecraft name, UUID or Discord name"
            aria-label="Minecraft name, UUID or Discord name"
            minLength={2}
            maxLength={40}
          />
          <Button type="submit" disabled={busy || q.trim().length < 2}>{busy ? 'Searching…' : 'Search'}</Button>
        </form>
        {err && <Notice tone="bad">{err}</Notice>}
        {done && <Notice tone="good">{done}</Notice>}
        {rows && (
          rows.length === 0 ? (
            <p className="muted">No players match.</p>
          ) : (
            <ul className="adm-results">
              {rows.map((p) => (
                <li key={p.accountId}>
                  <img src={avatarUrl(p.uuid, 32)} alt="" width={32} height={32} />
                  <span className="adm-who">
                    <strong>{p.username}</strong>
                    <span className="adm-stat-sub">
                      {p.discordUsername ? `@${p.discordUsername} · ` : ''}joined {dateFmt.format(new Date(p.createdAt))}
                      {p.bannedAt ? ' · suspended' : ''}
                    </span>
                  </span>
                  <Badge tone={tierTone(p.tier)}>
                    {p.tier === 'free' ? 'Free' : p.tier === 'pro' ? 'Pro' : 'Max'}
                    {p.status !== 'none' && p.status !== 'active' ? ` · ${p.status}` : ''}
                  </Badge>
                  <Button size="sm" variant="secondary" onClick={() => { setDone(null); setEditing(p); }}>Change plan</Button>
                </li>
              ))}
            </ul>
          )
        )}
      </Card>
      <PlanDialog
        player={editing}
        onClose={() => setEditing(null)}
        onDone={(p, tier) => {
          setRows((r) => r?.map((x) => (x.accountId === p.accountId ? { ...x, tier, status: tier === 'free' ? 'none' : 'comp' } : x)) ?? null);
          setDone(tier === 'free' ? `Removed ${p.username}'s plan.` : `${p.username} now has ${tier === 'pro' ? 'Pro' : 'Max'}.`);
        }}
      />
    </div>
  );
}
