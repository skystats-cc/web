import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { t } from '../lib/i18n';
import { NewsDrawer } from './NewsDrawer';
import { avatarUrl } from '../lib/format';
import { Link, usePath } from '../lib/router';
import { useSession } from '../lib/session';
import { useIsStaff } from '../lib/staff';

export function Header() {
  const { account, pending, loading } = useSession();
  const staff = useIsStaff();
  const path = usePath();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);

  // Fit the header to the space it really has (names, languages and fonts change widths):
  // level 0 = everything, 1 = drop the search hint and shorten "Sign in with Discord",
  // 2 = also fold the page links into the menu. Never wrap or overlap.
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const fit = () => {
      for (const level of [0, 1, 2]) {
        el.dataset.fit = String(level);
        if (level === 2 || el.scrollWidth <= el.clientWidth + 1) break;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    void document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [account?.username, pending?.discordUsername, loading, staff]);
  const nav = (href: string, label: string) => (
    <Link href={href} className={`navlink ${path === href ? 'active' : ''}`}>
      {label}
    </Link>
  );

  return (
    <header className="topnav">
      <div className="wrap topnav-inner" ref={inner} data-fit="0">
        <Link href="/" className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>
            SkyStats<span className="dim">.cc</span>
          </span>
        </Link>
        <button className="ghost menu-toggle" aria-expanded={menu} aria-controls="main-nav" onClick={() => setMenu((m) => !m)}>
          <span aria-hidden>☰</span>
          <span className="sr-only">Menu</span>
        </button>
        <nav id="main-nav" className={menu ? 'open' : ''}>
          {nav('/', t('nav.status'))}
          {nav('/bazaar', t('nav.bazaar'))}
          {nav('/methods', t('nav.methods'))}
          {nav('/leaderboards', t('nav.leaderboards'))}
          {account && nav('/me', t('nav.profiles'))}
          {account && nav('/alerts', t('nav.alerts'))}
          {nav('/pricing', t('nav.plans'))}
          {nav('/settings', t('nav.settings'))}
          {staff && nav('/staff', 'Staff')}
        </nav>
        <div className="account row">
          <button
            className="ghost tiny palette-hint"
            title="Search (Ctrl K)"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
          >
            Search <kbd>{t('palette.hint')}</kbd>
          </button>
          <NewsDrawer />
          {loading ? null : account ? (
            <Link href="/me" className="chip-account" title="Your profiles">
              <img src={avatarUrl(account.uuid, 24)} alt="" width={24} height={24} />
              {account.username}
            </Link>
          ) : pending ? (
            // Signed up with Discord; Minecraft not paired yet
            <Link href="/link" className="chip-account pending" title="Finish setting up: pair your Minecraft account">
              <span className="initial-mark small" aria-hidden>
                {(pending.discordUsername ?? '?').slice(0, 1).toUpperCase()}
              </span>
              {pending.discordUsername ?? 'Discord'}
              <span className="badge accent">Pair Minecraft</span>
            </Link>
          ) : (
            <span className="row">
              <a className="button ghost" href={api.discord.startUrl('login')} title="Sign in with Discord">
                Sign in<span className="long"> with Discord</span>
              </a>
              <Link href="/link" className="button">
                Link Minecraft
              </Link>
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
