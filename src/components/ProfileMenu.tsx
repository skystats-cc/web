import { useEffect, useRef, useState } from 'react';
import { useAccountTheme } from '../lib/accountTheme';
import { avatarUrl } from '../lib/format';
import { statusHref } from '../lib/links';
import { Link, navigate, usePath } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { Badge, Switch } from '../ui';
import { AppearancePicker } from './AppearancePicker';

/** Bottom-left account button: opens quick options instead of jumping straight to Settings */
export function ProfileMenu() {
  const { account, logout } = useSession();
  const staff = useIsStaff();
  const { canTheme, perks, setPerks } = useAccountTheme();
  const path = usePath();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]);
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

  if (!account) return null;
  return (
    <div className="profile-menu-wrap" ref={root}>
      {open && (
        <div className="profile-menu" id="profile-menu" role="region" aria-label="Account menu">
          <div className="profile-menu-head">
            <img src={avatarUrl(account.uuid, 36)} alt="" width={36} height={36} />
            <span>
              <strong>{account.username}</strong>
              {canTheme ? <Badge tone="accent">Pro / Max</Badge> : <span className="muted small">Free plan</span>}
            </span>
          </div>

          <div className="profile-menu-section">
            <span className="profile-menu-label">Appearance</span>
            <AppearancePicker />
          </div>

          {canTheme && (
            <div className="profile-menu-section">
              <Switch checked={perks} onChange={setPerks} label="Show my perks" hint="Your theme colours. Off keeps them saved." />
            </div>
          )}

          <nav className="profile-menu-links" aria-label="Account">
            <Link href="/settings">Settings</Link>
            {staff && <Link href="/staff">Admin</Link>}
            <a href={statusHref()}>Status</a>
            <button type="button" onClick={() => void logout().then(() => navigate('/'))}>Sign out</button>
          </nav>
        </div>
      )}
      <button ref={button} type="button" className="side-user" aria-expanded={open} aria-controls="profile-menu" title="Account menu" onClick={() => setOpen((o) => !o)}>
        <img src={avatarUrl(account.uuid, 26)} alt="" width={26} height={26} />
        <span className="side-user-text">
          <strong>{account.username}</strong>
          <span>Signed in</span>
        </span>
        <svg className="side-user-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 15l6-6 6 6" />
        </svg>
      </button>
    </div>
  );
}
