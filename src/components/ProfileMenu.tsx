import { useEffect, useRef, useState } from 'react';
import { useAccountTheme } from '../lib/accountTheme';
import { api } from '../lib/api';
import { Link, navigate, usePath } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { Badge, Switch } from '../ui';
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
  const { canTheme, perks, setPerks } = useAccountTheme();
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
            <Avatar src={me.image} size={36} className={me.isDiscord ? 'avatar-round' : ''} />
            <span>
              <strong>{me.name}</strong>
              {me.handle && <span className="muted small">{me.handle}</span>}
              {canTheme ? <Badge tone="accent">Pro / Max</Badge> : <span className="muted small">Free plan</span>}
            </span>
          </div>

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

          {canTheme && (
            <div className="profile-menu-section">
              <Switch checked={perks} onChange={setPerks} label="Show my perks" hint="Your theme colours. Off keeps them saved." />
            </div>
          )}

          <nav className="profile-menu-links" aria-label="Account">
            <Link href="/profile">Profile</Link>
            <Link href="/settings">Settings</Link>
            {staff && <Link href="/staff">Admin</Link>}
            <button type="button" onClick={() => void logout().then(() => navigate('/'))}>Sign out</button>
          </nav>
        </div>
      )}
      <button ref={button} type="button" className="side-user" aria-expanded={open} aria-controls="profile-menu" title="Account menu" onClick={() => setOpen((o) => !o)}>
        <Avatar src={me.image} size={26} className={me.isDiscord ? 'avatar-round' : ''} />
        <span className="side-user-text">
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
