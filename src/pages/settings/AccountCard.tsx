import { useEffect, useState } from 'react';
import { Avatar, useIdentity } from '../../components/Avatar';
import { api } from '../../lib/api';
import { avatarUrl } from '../../lib/format';
import { useSession } from '../../lib/session';
import { DiscordIcon } from '../../components/icons';
import { Badge, Button, Card, ConfirmDialog, Notice } from '../../ui';

interface Alt {
  uuid: string;
  username: string | null;
  current: boolean;
}

/** Who you are: your Discord profile, and the Minecraft accounts linked to it */
export function AccountCard({ onDisconnect }: { onDisconnect: () => void }) {
  const { account, discord, reload } = useSession();
  const me = useIdentity();
  const [alts, setAlts] = useState<Alt[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Alt | null>(null);
  const load = () => api.discord.accounts().then((r) => setAlts(r.accounts)).catch(() => setAlts([]));
  useEffect(() => {
    void load();
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!me || !account) return null;

  const switchTo = async (uuid: string) => {
    setError(null);
    try {
      await api.discord.switchTo(uuid);
      await reload();
    } catch {
      setError("Couldn't switch account.");
    }
  };

  const removeAccount = async (uuid: string) => {
    const res = await fetch(`/v1/me/accounts/${uuid}`, { method: 'DELETE' });
    if (!res.ok) throw new Error("Couldn't remove that account.");
    await load();
  };
  const list = alts.length ? alts : [{ uuid: account.uuid, username: account.username, current: true }];

  return (
    <>
    <Card title="Account" action={discord ? <Badge tone="brand"><DiscordIcon width={12} height={12} /> Discord</Badge> : undefined}>
      <div className="set-identity">
        <Avatar src={me.image} size={56} className={me.isDiscord ? 'avatar-round' : ''} />
        <div>
          <strong className="set-name">{me.name}</strong>
          {me.handle && me.handle !== `@${me.name}` && <span className="muted small"> {me.handle}</span>}
          <p className="muted small">{discord ? 'You sign in with Discord. Your profile comes from there.' : 'You signed in with Minecraft. Connect Discord to sign in with it and use the bot.'}</p>
        </div>
      </div>

      <h3 className="set-sub">Minecraft accounts</h3>
      {error && <Notice tone="bad">{error}</Notice>}
      <ul className="set-accounts">
        {list.map((a) => (
          <li key={a.uuid} className={a.current ? 'on' : ''}>
            <img src={avatarUrl(a.uuid, 28)} alt="" width={28} height={28} className="avatar" />
            <span className="grow">{a.username ?? a.uuid.slice(0, 8)}</span>
            {a.current ? <span className="muted small">Playing as</span> : <Button size="sm" variant="secondary" onClick={() => void switchTo(a.uuid)}>Switch</Button>}
            {discord && !a.current && <Button size="sm" variant="danger-outline" onClick={() => setRemoving(a)}>Remove</Button>}
          </li>
        ))}
      </ul>

      <div className="set-actions">
        {discord ? (
          <Button variant="secondary" onClick={onDisconnect}>Disconnect Discord</Button>
        ) : (
          <Button variant="discord" href={api.discord.startUrl('link')}>Connect Discord</Button>
        )}
        <Button variant="secondary" href="/link">Link another Minecraft account</Button>
      </div>
    </Card>
    <ConfirmDialog
      open={removing !== null}
      onClose={() => setRemoving(null)}
      title={`Remove ${removing?.username ?? 'this account'}?`}
      confirmLabel="Remove"
      tone="danger"
      onConfirm={async () => {
        if (removing) await removeAccount(removing.uuid);
      }}
    >
      <p>{removing?.username ?? 'This account'} will no longer be linked to your Discord. The SkyStats account and its history stay; you can link it again later from the mod.</p>
    </ConfirmDialog>
    </>
  );
}
