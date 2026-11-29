import { statusHref } from '../lib/links';
import { Link } from '../lib/router';

const COLUMNS: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    title: 'SkyStats',
    links: [
      { href: '/download', label: 'Download' },
      { href: 'https://github.com/skystats-cc', label: 'GitHub', external: true },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/link', label: 'Link Minecraft' },
      { href: '/settings', label: 'Settings' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { href: statusHref(), label: 'SkyStats status', external: true },
      { href: 'https://status.hypixel.net', label: 'Hypixel status', external: true },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/terms', label: 'Terms of use' },
      { href: '/privacy', label: 'Privacy notice' },
      { href: '/cookies', label: 'Cookies' },
    ],
  },
];

/** Site footer: brand on the left, link columns, and the not-affiliated notice. Left-aligned with the page content. */
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer-inner">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            <img src="/favicon.svg" alt="" width={24} height={24} />
            <span>SkyStats</span>
          </Link>
          <p>Hypixel SkyBlock money tracking for players and co-ops.</p>
          <p className="footer-copy">© {new Date().getFullYear()} SkyStats</p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} className="footer-col" aria-label={col.title}>
            <h2>{col.title}</h2>
            <ul>
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a href={l.href} target="_blank" rel="noreferrer">
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href}>{l.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <p className="footer-legal">
          Not affiliated with Hypixel. Not an official Minecraft service; not approved by or associated with Mojang or Microsoft. Status data
          from status.hypixel.net.
        </p>
      </div>
    </footer>
  );
}
