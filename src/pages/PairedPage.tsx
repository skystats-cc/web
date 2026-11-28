import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { avatarUrl } from '../lib/format';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';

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
        <section className="card center">
          <h2>Nothing paired in this browser yet</h2>
          <Link href="/link" className="button">Link Minecraft</Link>
        </section>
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
      <h1 className="page-title center" role="status">
        {via === 'discord' ? 'Discord connected' : both ? 'All paired' : 'Minecraft paired'}
      </h1>
      <p className="lede center">
        {both
          ? `${account.username} and ${discord?.discordUsername ?? 'your Discord account'} are now one SkyStats account.`
          : `This browser is signed in as ${account.username}.`}
      </p>

      <section className="card paired-pair">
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
              <a className="button ghost tiny" href={api.discord.startUrl('link')}>Connect Discord</a>
            </>
          )}
        </div>
      </section>

      {discordBlocked && (
        <p className="notice small">
          Your Discord account is already connected to another Minecraft account. Connecting more than one needs Pro or Max, so
          we paired Minecraft on its own. You can change this any time in <Link href="/settings">Settings</Link>.
        </p>
      )}

      <section className="card">
        <h2>Next steps</h2>
        <ul className="list next-steps">
          <li>
            <span>
              <strong>Play with the SkyStats mod on.</strong> Your coins are recorded while you play; the first chart appears after a
              few minutes in SkyBlock.
            </span>
          </li>
          <li>
            <span><strong>See your dashboard</strong> for profiles, coins and sessions.</span>
            <Link href="/me" className="button tiny right">Open</Link>
          </li>
          {both && (
            <li>
              <span><strong>Use the bot:</strong> <code>/me</code>, <code>/bz</code> and <code>/alerts</code> in Discord now know who you are.</span>
            </li>
          )}
          <li>
            <span><strong>Check your privacy settings.</strong> Everything public is off until you turn it on.</span>
            <Link href="/settings" className="button ghost tiny right">Settings</Link>
          </li>
        </ul>
      </section>
    </main>
  );
}
