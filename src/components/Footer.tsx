import { Link } from '../lib/router';

/** One quiet line under every page */
export function Footer() {
  return (
    <footer className="site-foot wrap">
      <span>Not affiliated with Hypixel, Mojang or Microsoft.</span>
      <nav aria-label="Legal">
        <Link href="/legal/terms-of-use">Terms of Use</Link>
        <Link href="/legal/terms-of-service">Terms of Service</Link>
        <Link href="/legal/privacy-notice">Privacy</Link>
        <Link href="/legal/cookies">Cookies</Link>
      </nav>
    </footer>
  );
}
