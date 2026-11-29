import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { avatarUrl } from '../lib/format';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';
import { Button, Card, List, ListItem, Notice } from '../ui';

interface DiscordState {
  linked: boolean;
  discordUsername: string | null;
}

/**
 * Confirmation after pairing Minecraft (with or without a Discord sign-up) or connecting Discord.
 * ?via=minecraft|discord, and &discord=alt when Discord couldn't be added (second account on a free plan).
 */
export function PairedPage() {
  const { account, loading } = useSession();
  const [discord, setDiscord] = useState<DiscordState | null>(null);
  const q = new URLSearchParams(window.location.search);
  const via = q.get('via') === 'discord' ? 'discord' : 'minecraft';
  const discordBlocked = q.get('discord') === 'alt';

  useEffect(() => {
    if (account) api.discord.status().then(setDiscord).catch(() => setDiscord({ linked: false, discordUsername: null }));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <main className="wrap narrow" />;
  if (!account)
    return (
      <main className="wrap narrow">
        <Card center title="Nothing paired in this browser yet">
          <Button href="/link">Link Minecraft</Button>
        </Card>
      </main>
    );

  const both = discord?.linked === true;
  return (
    <main className="wrap narrow paired">
      <div className="paired-check" aria-hidden>
        <svg viewBox="0 0 52 52" width="72" height="72">
          <circle cx="26" cy="26" r="24" />
          <path d="M15 27l7 7 15-16" />
        </svg>
      </div>
      <h1 className="page-title center">
        {via === 'discord' ? 'Discord connected' : both ? 'All paired' : 'Minecraft paired'}
      </h1>
      <p className="lede center">
        {both
          ? `${account.username} and ${discord?.discordUsername ?? 'your Discord account'} are now one SkyStats account.`
          : `This browser is signed in as ${account.username}.`}
      </p>

      <Card className="paired-pair" label="Your linked accounts">
        <div className="paired-side">
          <img className="avatar-lg" src={avatarUrl(account.uuid, 64)} alt="" width={64} height={64} />
          <strong>{account.username}</strong>
          <span className="muted small">Minecraft</span>
        </div>
        <span className={`paired-link ${both ? 'on' : ''}`} aria-hidden>
          {both ? '⟷' : '·'}
        </span>
        <div className="paired-side">
          {discord === null ? (
            <span className="muted small">Checking Discord…</span>
          ) : discord.linked ? (
            <>
              <span className="initial-mark big" aria-hidden>
                {(discord.discordUsername ?? '?').slice(0, 1).toUpperCase()}
              </span>
              <strong>{discord.discordUsername ?? 'Discord'}</strong>
              <span className="muted small">Discord</span>
            </>
          ) : (
            <>
              <span className="initial-mark big dim" aria-hidden>?</span>
              <strong>Discord</strong>
              <span className="muted small">Optional</span>
              <Button variant="secondary" size="sm" href={api.discord.startUrl('link')}>Connect Discord</Button>
            </>
          )}
        </div>
      </Card>

      {discordBlocked && (
        <Notice tone="warn">
          Your Discord account is already connected to another Minecraft account. Connecting more than one needs Pro or Max, so
          we paired Minecraft on its own. You can change this any time in <Link href="/settings">Settings</Link>.
        </Notice>
      )}

      <Card title="Next steps">
        <List>
          <ListItem>
            <span>
              <strong>Play with the SkyStats mod on.</strong> Your coins are recorded while you play; the first chart appears after a
              few minutes in SkyBlock.
            </span>
          </ListItem>
          {both && (
            <ListItem>
              <span><strong>Use the bot:</strong> <code>/me</code>, <code>/bz</code> and <code>/alerts</code> in Discord now know who you are.</span>
            </ListItem>
          )}
          <ListItem trailing={<Button variant="secondary" size="sm" href="/settings">Settings</Button>}>
            <span><strong>Check your privacy settings.</strong> Everything public is off until you turn it on.</span>
          </ListItem>
        </List>
      </Card>
    </main>
  );
}
