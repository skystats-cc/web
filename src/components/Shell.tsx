import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { onStatusHost, siteBase, statusHref } from '../lib/links';
import { Link, usePath } from '../lib/router';
import { useSession } from '../lib/session';
import { Button } from '../ui';
import { Icon } from './Icon';
import { ICONS, NAV, titleFor, type NavItem } from './nav';
import { ProfileMenu } from './ProfileMenu';
import { QuickSwitcher } from './QuickSwitcher';

function readJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, v: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* this visit only */
  }
}

/**
 * The app frame: the shared sidebar (brand, Jump to…, grouped and collapsible sections, account)
 * and a top bar. On phones the sidebar slides in from the menu button; on desktop it can shrink to icons.
 */
/** Sign-in starts on the main site, also from status.skystats.cc */
function signInUrl() {
  const u = api.discord.startUrl('login');
  return u.startsWith('/') ? siteBase() + u : u;
}

/** `topbar={false}`: the page has its own header (status page), so the top bar only shows on phones for the menu button */
export function Shell({ children, topbar = true }: { children: ReactNode; topbar?: boolean }) {
  const { account, pending, loading } = useSession();
  const realPath = usePath();
  // status.skystats.cc serves the status page at /
  const path = onStatusHost() ? '/status' : realPath;
  const [menu, setMenu] = useState(false);
  const [jump, setJump] = useState(false);
  const [closed, setClosed] = useState<Record<string, boolean>>(() => readJson('ss:nav-closed', {}));
  const [rail, setRail] = useState<boolean>(() => readJson('ss:nav-rail', false));
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menu) setMenu(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setJump((j) => !j);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const toggleSection = (key: string) => {
    const next = { ...closed, [key]: !closed[key] };
    setClosed(next);
    writeJson('ss:nav-closed', next);
  };
  const toggleRail = () => {
    setRail(!rail);
    writeJson('ss:nav-rail', !rail);
  };
  const isActive = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));
  const link = (i: NavItem) => {
    const on = isActive(i.href);
    const cls = `side-link fx-row ${on ? 'active' : ''} ${i.gold ? 'gold' : ''}`;
    const body = (
      <>
        <Icon d={i.icon} />
        <span className="side-label-text">{i.label}</span>
      </>
    );
    // Status is its own site in production (status.skystats.cc)
    if (i.href === '/status') return <a key={i.href} href={statusHref()} className={cls} aria-current={on ? 'page' : undefined} title={rail ? i.label : undefined}>{body}</a>;
    return (
      <Link key={i.href} href={i.href} className={cls} aria-current={on ? 'page' : undefined} title={rail ? i.label : undefined}>
        {body}
      </Link>
    );
  };

  const signedIn = Boolean(account);
  const sections = NAV.map((s) => ({ ...s, items: s.items.filter((i) => signedIn || !i.auth) })).filter((s) => s.items.length);

  return (
    <div className={`app ${menu ? 'menu-open' : ''} ${rail ? 'rail' : ''} ${topbar ? '' : 'no-topbar'}`}>
      <aside className="sidebar" aria-label="Main">
        <div className="side-top">
          <Link href="/" className="side-brand">
            <img src="/favicon.svg" alt="" width={18} height={18} />
            <span className="side-label-text">SkyStats</span>
          </Link>
          <button type="button" className="side-collapse" aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'} aria-pressed={rail} onClick={toggleRail}>
            <Icon d={ICONS.panel} />
          </button>
        </div>
        <button type="button" className="side-search" onClick={() => setJump(true)} aria-keyshortcuts="Control+K" title={rail ? 'Jump to… (Ctrl K)' : undefined}>
          <Icon d={ICONS.search} size={14} />
          <span className="side-label-text grow">Jump to…</span>
          <kbd className="side-label-text">Ctrl K</kbd>
        </button>
        <nav id="main-nav" className={menu ? 'open' : ''}>
          {sections.map((s) => {
            const open = !closed[s.key] || rail;
            return (
              <div key={s.key} className="side-section">
                {s.label && (
                  <button type="button" className="side-group" aria-expanded={open} onClick={() => toggleSection(s.key)}>
                    <span>{s.label}</span>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="side-caret">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                )}
                {open && <div className="side-items">{s.items.map(link)}</div>}
              </div>
            );
          })}
        </nav>
        <div className="side-spacer" />
        <div className="side-account">
          {loading ? null : account ? (
            <ProfileMenu />
          ) : pending ? (
            <Link href="/link" className="side-user fx-row" title="Link your Minecraft account">
              <span className="initial-mark small" aria-hidden>
                {(pending.discordUsername ?? '?').slice(0, 1).toUpperCase()}
              </span>
              <span className="side-user-text side-label-text">
                <strong>{pending.discordUsername ?? 'Discord'}</strong>
                <span className="accent-text">Link Minecraft</span>
              </span>
            </Link>
          ) : (
            <Button variant="secondary" href={signInUrl()} className="side-signin">
              Sign in
            </Button>
          )}
        </div>
      </aside>
      <button className="scrim" aria-label="Close navigation" tabIndex={menu ? 0 : -1} onClick={() => setMenu(false)} />

      <div className="app-main">
        <header className="topbar">
          <button className="icon-button menu-toggle" aria-expanded={menu} aria-controls="main-nav" onClick={() => setMenu((m) => !m)}>
            <Icon d={ICONS.menu} />
            <span className="sr-only">Menu</span>
          </button>
          <span className="topbar-title">{titleFor(path)}</span>
          <span className="grow" />
          <button type="button" className="icon-button search-mobile" aria-label="Jump to" onClick={() => setJump(true)}>
            <Icon d={ICONS.search} />
          </button>
          {!account && !pending && !loading && (
            <Button size="sm" variant="discord" href={signInUrl()} className="topbar-cta">
              Sign in with Discord
            </Button>
          )}
        </header>
        {pending && !path.startsWith('/link') && (
          <div className="link-banner" role="status">
            <span>Signed in with Discord. Link your Minecraft account to start tracking.</span>
            <Button size="sm" href="/link">Link Minecraft</Button>
          </div>
        )}
        {children}
      </div>
      <QuickSwitcher open={jump} onClose={() => setJump(false)} />
    </div>
  );
}
