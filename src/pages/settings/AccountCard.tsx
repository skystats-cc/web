import { useEffect, useState } from 'react';
import { Avatar, useIdentity } from '../../components/Avatar';
import { api } from '../../lib/api';
import { avatarUrl } from '../../lib/format';
import { useSession } from '../../lib/session';
import { Badge, Button, Card, Notice } from '../../ui';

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
  useEffect(() => {
    api.discord.accounts().then((r) => setAlts(r.accounts)).catch(() => setAlts([]));
  }, [account?.uuid]);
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

  return (
    <Card title="Account" action={discord ? <Badge tone="brand">Discord</Badge> : undefined}>
      <div className="set-identity">
        <Avatar src={me.image} size={56} className={me.isDiscord ? 'avatar-round' : ''} />
        <div>
          <strong>{me.name}</strong>
          {me.handle && <span className="muted small"> {me.handle}</span>}
          <p className="muted small">{discord ? 'You sign in with Discord. Your profile comes from there.' : 'You signed in with Minecraft. Connect Discord to sign in with it and use the bot.'}</p>
        </div>
      </div>

      <h3 className="set-sub">Minecraft accounts</h3>
      {error && <Notice tone="bad">{error}</Notice>}
      <ul className="set-accounts">
        {(alts.length ? alts : [{ uuid: account.uuid, username: account.username, current: true }]).map((a) => (
          <li key={a.uuid} className={a.current ? 'on' : ''}>
            <img src={avatarUrl(a.uuid, 28)} alt="" width={28} height={28} className="avatar" />
            <span className="grow">{a.username ?? a.uuid.slice(0, 8)}</span>
            {a.current ? <span className="muted small">Playing as</span> : <Button size="sm" variant="secondary" onClick={() => void switchTo(a.uuid)}>Switch</Button>}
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
  );
}
