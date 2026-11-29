import type { HypixelStatus } from '@skystats/api-client';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { avatarUrl } from '../lib/format';
import { statusHref } from '../lib/links';
import { Link, usePath } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { Button } from '../ui';
import { skyblockComponent, toneFor, type Tone } from '../lib/status';

// ---------------------------------------------------------------- icons (stroke, 15px, decorative)
const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  status: 'M3 12h4l3-8 4 16 3-8h4',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  admin: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z',
};
function Icon({ d }: { d: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}

const TITLES: [RegExp, string][] = [
  [/^\/download/, 'Download'],
  [/^\/settings/, 'Settings'],
  [/^\/staff/, 'Admin'],
  [/^\/link/, 'Link Minecraft'],
  [/^\/paired/, 'Paired'],
  [/^\/(privacy|cookies)/, 'Privacy'],
  [/^\/terms/, 'Terms'],
];
const titleFor = (path: string) => TITLES.find(([re]) => re.test(path))?.[1] ?? 'Home';

function StatusPill({ status, error }: { status: HypixelStatus | null; error: Error | null }) {
  let tone: Tone = 'unknown';
  let text = 'Checking Hypixel…';
  if (error) text = "Can't reach SkyStats";
  else if (status) {
    const sb = skyblockComponent(status);
    if (sb && sb.status !== 'operational') {
      tone = 'bad';
      text = `SkyBlock: ${sb.status.replace(/_/g, ' ')}`;
    } else if (status.indicator === 'unknown') text = 'Hypixel status unknown';
    else {
      tone = toneFor(status.indicator);
      text = tone === 'good' ? 'SkyBlock is up' : status.description;
    }
  }
  return (
    <span role="status" className="status-wrap">
      <a className={`status-pill tone-${tone}`} href={statusHref()} title="SkyStats and Hypixel status">
        <span className="dot" aria-hidden />
        {text}
      </a>
    </span>
  );
}

/**
 * The app frame: a sidebar (brand, navigation, account) and a top bar (page title, Hypixel status,
 * main action). On phones the sidebar slides in from the menu button.
 */
export function Shell({ status, children }: { status: { data: HypixelStatus | null; error: Error | null }; children: ReactNode }) {
  const { account, pending, loading } = useSession();
  const staff = useIsStaff();
  const path = usePath();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  // Close the drawer with Escape
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const active = (href: string) => (href === '/' ? titleFor(path) === 'Home' : path === href || path.startsWith(`${href}/`));
  const item = (href: string, label: string, icon: string) => (
    <Link href={href} className={`side-link ${active(href) ? 'active' : ''}`} aria-current={active(href) ? 'page' : undefined}>
      <Icon d={icon} />
      <span className="grow">{label}</span>
    </Link>
  );

  return (
    <div className={`app ${menu ? 'menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Main">
        <Link href="/" className="side-brand">
          <img src="/favicon.svg" alt="" width={22} height={22} />
          <span>SkyStats</span>
        </Link>
        <nav id="main-nav" className={menu ? 'open' : ''}>
          {item('/', 'Home', I.home)}
          {item('/download', 'Download', I.download)}
          <a href={statusHref()} className="side-link">
            <Icon d={I.status} />
            <span className="grow">Status</span>
          </a>
          {account && item('/settings', 'Settings', I.settings)}
          {staff && item('/staff', 'Admin', I.admin)}
        </nav>
        <div className="side-spacer" />
        <div className="side-account">
          {loading ? null : account ? (
            <Link href="/settings" className="side-user" title="Account settings">
              <img src={avatarUrl(account.uuid, 26)} alt="" width={26} height={26} />
              <span className="side-user-text">
                <strong>{account.username}</strong>
                <span>Signed in</span>
              </span>
            </Link>
          ) : pending ? (
            <Link href="/link" className="side-user" title="Finish setting up: pair your Minecraft account">
              <span className="initial-mark small" aria-hidden>
                {(pending.discordUsername ?? '?').slice(0, 1).toUpperCase()}
              </span>
              <span className="side-user-text">
                <strong>{pending.discordUsername ?? 'Discord'}</strong>
                <span className="accent-text">Pair Minecraft to finish</span>
              </span>
            </Link>
          ) : (
            <div className="side-signin">
              <Button href="/link">Link Minecraft</Button>
              <Button variant="secondary" href={api.discord.startUrl('login')}>
                Continue with Discord
              </Button>
            </div>
          )}
        </div>
      </aside>
      <button className="scrim" aria-label="Close navigation" tabIndex={menu ? 0 : -1} onClick={() => setMenu(false)} />

      <div className="app-main">
        <header className="topbar">
          <button className="icon-button menu-toggle" aria-expanded={menu} aria-controls="main-nav" onClick={() => setMenu((m) => !m)}>
            <Icon d={I.menu} />
            <span className="sr-only">Menu</span>
          </button>
          <span className="topbar-title">{titleFor(path)}</span>
          <span className="grow" />
          <StatusPill status={status.data} error={status.error} />
          {!account && !pending && !loading && (
            <Button size="sm" href="/link" className="topbar-cta">
              Link Minecraft
            </Button>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
