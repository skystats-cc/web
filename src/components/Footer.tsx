import { LINKS, statusHref } from '../lib/links';
import { Link } from '../lib/router';

/**
 * Shared footer (board "Footer (shared)"): brand, Product / Community / Legal columns with mono headings,
 * then the © and not-affiliated line. Sits at the end of <main> on the app pages, the legal pages and the status page.
 */
export function Footer() {
  return (
    <footer className="site-footer2">
      <div className="sf-inner">
        <div className="sf-cols">
          <div className="sf-brand">
            <span className="sf-logo">
              <img src="/favicon.svg" alt="" width={18} height={18} />
              SkyStats
            </span>
            <span>Money tracking for Hypixel SkyBlock. A Fabric mod and a website.</span>
          </div>
          <nav aria-label="Product" className="sf-col">
            <span className="sf-head">PRODUCT</span>
            <Link href="/download">Download</Link>
            <Link href="/upgrade">Upgrade</Link>
            <a href={statusHref()}>Status</a>
            <a href={`${LINKS.modRepo}/releases`}>Changelog</a>
          </nav>
          <nav aria-label="Community" className="sf-col">
            <span className="sf-head">COMMUNITY</span>
            {LINKS.discord && <a href={LINKS.discord}>Discord</a>}
            <a href={LINKS.github}>GitHub</a>
            <a href={`${LINKS.modRepo}/issues`}>Report a bug</a>
          </nav>
          <nav aria-label="Legal" className="sf-col">
            <span className="sf-head">LEGAL</span>
            <Link href="/legal/terms-of-use">Terms of Use</Link>
            <Link href="/legal/terms-of-service">Terms of Service</Link>
            <Link href="/legal/privacy-notice">Privacy notice</Link>
            <Link href="/legal/cookies">Cookies</Link>
          </nav>
        </div>
        <div className="sf-bottom">
          <span>© {new Date().getFullYear()} SkyStats. Not affiliated with Hypixel, Mojang or Microsoft.</span>
          <span className="sf-mono">made for SkyBlock players</span>
        </div>
      </div>
    </footer>
  );
}
