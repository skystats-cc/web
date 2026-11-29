import { useSession } from '../lib/session';
import { avatarUrl } from '../lib/format';
import { DiscordIcon } from './icons';

/**
 * "You" on SkyStats is your Discord profile: one Discord user can have several Minecraft accounts
 * linked, so the Minecraft account is only what you're playing as. Falls back to the Minecraft head
 * for accounts that haven't linked Discord.
 */
export function useIdentity() {
  const { account, discord } = useSession();
  if (!account) return null;
  const name = discord?.name ?? account.username;
  return {
    name,
    handle: discord?.username ? `@${discord.username}` : null,
    // Linked Discord users show their Discord picture, or the Discord logo if they have none. Never the Minecraft head.
    image: discord ? (discord.avatarUrl ?? null) : avatarUrl(account.uuid, 64),
    isDiscord: Boolean(discord),
    minecraft: account.username,
  };
}

export function Avatar({ src, size = 26, className }: { src: string | null; size?: number; className?: string }) {
  if (!src) {
    return (
      <span className={['avatar avatar-round avatar-discord', className].filter(Boolean).join(' ')} style={{ width: size, height: size }} aria-hidden="true">
        <DiscordIcon width={Math.round(size * 0.58)} height={Math.round(size * 0.58)} />
      </span>
    );
  }
  return <img src={src} alt="" width={size} height={size} className={['avatar', className].filter(Boolean).join(' ')} />;
}
