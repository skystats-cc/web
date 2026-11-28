import type { Entitlement, HypixelStatus } from '@skystats/api-client';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { avatarUrl } from '../lib/format';
import { t } from '../lib/i18n';
import { Link, usePath } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';
import { skyblockComponent, toneFor, type Tone } from '../lib/status';
import { NewsDrawer } from './NewsDrawer';

// ---------------------------------------------------------------- icons (stroke, 15px, decorative)
const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  bazaar: 'M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4',
  methods: 'M4 19h16M6 15l4-4 3 3 5-6',
  boards: 'M8 21V11M16 21V7M12 21V3M4 21v-6M20 21v-9',
  profiles: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  alerts: 'M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0',
  wrapped: 'M4 8h16v12H4zM2 8h20M12 8v12M12 8c-2-4-6-4-6-1s6 1 6 1 6 1 6-1-4-3-6 1',
  plans: 'M20 12V8H4v4M4 12v8h16v-8M2 8l10-5 10 5',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  dev: 'M8 9l-4 3 4 3M16 9l4 3-4 3M14 5l-4 14',
  staff: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
};
function Icon({ d }: { d: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}

const TITLES: [RegExp, string][] = [
  [/^\/$/, 'Home'],
  [/^\/bazaar$/, 'Bazaar'],
  [/^\/bazaar\//, 'Bazaar item'],
  [/^\/methods\/(new|edit)/, 'Custom method'],
  [/^\/methods/, 'Methods'],
  [/^\/leaderboards/, 'Leaderboards'],
  [/^\/me$/, 'My profiles'],
  [/^\/coop\//, 'Co-op'],
  [/^\/alerts/, 'Alerts'],
  [/^\/wrapped/, 'Wrapped'],
  [/^\/settings/, 'Settings'],
  [/^\/pricing/, 'Plans'],
  [/^\/billing/, 'Billing'],
  [/^\/link/, 'Link Minecraft'],
  [/^\/paired/, 'Paired'],
  [/^\/developers/, 'Developers'],
  [/^\/staff/, 'Staff'],
  [/^\/p\//, 'Player'],
  [/^\/(privacy|cookies)/, 'Privacy'],
  [/^\/terms/, 'Terms'],
];
const titleFor = (path: string) => TITLES.find(([re]) => re.test(path))?.[1] ?? 'SkyStats';

const TIER_LINE: Record<string, string> = { free: 'Free · 7-day history', pro: 'Pro · 90-day history', max: 'Max · all history' };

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
      <a className={`status-pill tone-${tone}`} href="https://status.hypixel.net" target="_blank" rel="noreferrer" title="Hypixel status (opens status.hypixel.net)">
        <span className="dot" aria-hidden />
        {text}
      </a>
    </span>
  );
}

/**
 * The app frame: a sidebar (brand, search, navigation, account) and a top bar (page title,
 * Hypixel status, news, main action). On phones the sidebar slides in from the menu button.
 */
export function Shell({ status, children }: { status: { data: HypixelStatus | null; error: Error | null }; children: ReactNode }) {
  const { account, pending, loading } = useSession();
  const staff = useIsStaff();
  const path = usePath();
  const [menu, setMenu] = useState(false);
  const [plan, setPlan] = useState<Entitlement | null>(null);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    if (!account) return setPlan(null);
    api.billing.entitlement().then(setPlan).catch(() => setPlan(null));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  // Close the drawer with Escape
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const active = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));
  const item = (href: string, label: string, icon: string, extra?: ReactNode) => (
    <Link href={href} className={`side-link ${active(href) ? 'active' : ''}`} aria-current={active(href) ? 'page' : undefined}>
      <Icon d={icon} />
      <span className="grow">{label}</span>
      {extra}
    </Link>
  );
  const openPalette = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));

  return (
    <div className={`app ${menu ? 'menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Main">
        <Link href="/" className="side-brand">
          <img src="/favicon.svg" alt="" width={22} height={22} />
          <span>SkyStats</span>
        </Link>
        <button className="side-search" onClick={openPalette}>
          <Icon d={I.search} />
          <span className="grow">Search</span>
          <kbd>{t('palette.hint')}</kbd>
        </button>
        <nav id="main-nav" className={menu ? 'open' : ''}>
          {item('/', 'Home', I.home)}
          {item('/bazaar', t('nav.bazaar'), I.bazaar)}
          {item('/methods', t('nav.methods'), I.methods)}
          {item('/leaderboards', t('nav.leaderboards'), I.boards)}
          {account && (
            <>
              <div className="side-label">You</div>
              {item('/me', t('nav.profiles'), I.profiles)}
              {item('/alerts', t('nav.alerts'), I.alerts)}
              {item('/wrapped', 'Wrapped', I.wrapped)}
            </>
          )}
          <div className="side-label">SkyStats</div>
          {item('/pricing', t('nav.plans'), I.plans)}
          {item('/settings', t('nav.settings'), I.settings)}
          {item('/developers', t('nav.developers'), I.dev)}
          {staff && item('/staff', 'Staff', I.staff)}
        </nav>
        <div className="side-spacer" />
        <div className="side-account">
          {loading ? null : account ? (
            <Link href="/me" className="side-user" title="Your profiles">
              <img src={avatarUrl(account.uuid, 26)} alt="" width={26} height={26} />
              <span className="side-user-text">
                <strong>{account.username}</strong>
                <span>{plan ? TIER_LINE[plan.tier] ?? plan.tier : 'Signed in'}</span>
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
              <Link href="/link" className="button">
                Link Minecraft
              </Link>
              <a className="button ghost" href={api.discord.startUrl('login')}>
                Continue with Discord
              </a>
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
          <button className="icon-button search-mobile" onClick={openPalette} aria-label="Search">
            <Icon d={I.search} />
          </button>
          <NewsDrawer />
          {account ? (
            <Link href="/alerts" className="button small">
              New alert
            </Link>
          ) : (
            !pending && (
              <Link href="/link" className="button small topbar-cta">
                Link Minecraft
              </Link>
            )
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
