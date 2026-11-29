import { useEffect, useRef, useState } from 'react';
import { useAccountTheme } from '../lib/accountTheme';
import { api } from '../lib/api';
import { Link, navigate, usePath } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { Icon } from './Icon';
import { ICONS } from './nav';
import { Avatar, useIdentity } from './Avatar';

interface Alt {
  uuid: string;
  username: string | null;
  current: boolean;
}

/** Bottom-left account button: opens quick options instead of jumping straight to Settings */
export function ProfileMenu() {
  const { account, logout, reload } = useSession();
  const me = useIdentity();
  const staff = useIsStaff();
  const { tier } = useAccountTheme();
  const path = usePath();
  const [open, setOpen] = useState(false);
  const [alts, setAlts] = useState<Alt[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]);
  // Minecraft accounts that share this Discord user, for a quick switch
  useEffect(() => {
    if (!open || !account) return;
    api.discord.accounts().then((r) => setAlts(r.accounts)).catch(() => setAlts([]));
  }, [open, account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!account || !me) return null;
  const switchTo = async (uuid: string) => {
    await api.discord.switchTo(uuid);
    setOpen(false);
    await reload();
  };
  return (
    <div className="profile-menu-wrap" ref={root}>
      {open && (
        <div className="profile-menu" id="profile-menu" role="region" aria-label="Account menu">
          <div className="profile-menu-head">
            <PlanAvatar src={me.image} size={36} round={me.isDiscord} tier={tier} />
            <span>
              <strong>{me.name}</strong>
              <span className="muted small">
                {me.handle ? `${me.handle} · ` : ''}
                {tier === 'free' ? 'Free plan' : <span className="gold-text plan-name">{tier === 'pro' ? 'Pro' : 'Max'}</span>}
              </span>
            </span>
          </div>

          {tier === 'free' && (
            <Link href="/upgrade" className="ui-btn ui-btn-gold-soft ui-btn-md pm-upgrade">
              <Icon d={ICONS.crown} size={16} />
              Upgrade
            </Link>
          )}
          {tier === 'pro' && (
            <Link href="/upgrade" className="pm-upgrade-max">
              <Icon d={ICONS.crown} />
              <span className="grow">Upgrade to Max</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </Link>
          )}

          {alts.length > 1 && (
            <div className="profile-menu-section">
              <span className="profile-menu-label">Playing as</span>
              {alts.map((a) => (
                <button key={a.uuid} type="button" className={`profile-alt ${a.current ? 'on' : ''}`} aria-pressed={a.current} onClick={() => !a.current && void switchTo(a.uuid)}>
                  <span>{a.username ?? a.uuid.slice(0, 8)}</span>
                  {a.current && <span className="muted small">current</span>}
                </button>
              ))}
            </div>
          )}

          <nav className="profile-menu-links" aria-label="Account">
            <Link href="/profile">Profile</Link>
            <Link href="/settings">Settings</Link>
            {tier !== 'free' && <Link href="/settings#plan">Manage plan</Link>}
            {staff && <Link href="/staff">Admin</Link>}
            <button type="button" onClick={() => void logout().then(() => navigate('/'))}>Sign out</button>
          </nav>
        </div>
      )}
      <button ref={button} type="button" className="side-user" aria-expanded={open} aria-controls="profile-menu" title="Account menu" onClick={() => setOpen((o) => !o)}>
        <PlanAvatar src={me.image} size={26} round={me.isDiscord} tier={tier} />
        <span className="side-user-text side-label-text">
          <strong>{me.name}</strong>
          <span>{me.handle ?? 'Signed in'}</span>
        </span>
        <svg className="side-user-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 15l6-6 6 6" />
        </svg>
      </button>
    </div>
  );
}

/** Avatar with the paid marks: a small gold crown for Pro and Max, plus a gold ring for Max */
export function PlanAvatar({ src, size, round, tier }: { src: string | null; size: number; round: boolean; tier: 'free' | 'pro' | 'max' }) {
  return (
    <span className={`plan-avatar plan-${tier}`} style={{ width: size, height: size }}>
      <Avatar src={src} size={size} className={round ? 'avatar-round' : ''} />
      {tier !== 'free' && (
        <span className="plan-crown" aria-label={tier === 'pro' ? 'Pro' : 'Max'} role="img">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /></svg>
        </span>
      )}
    </span>
  );
}
