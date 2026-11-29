import { ChangelogCard, SkyblockUpdatesCard } from '../components/SideFeeds';
import { DeviceIcon, DiscordIcon } from '../components/icons';
import { Reveal } from '../components/Reveal';
import { StoreButtons } from '../components/StoreButtons';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';
import { Button, Row } from '../ui';

interface Feature {
  title: string;
  text: string;
  points: string[];
  icon: 'coins' | 'coop' | 'bazaar' | 'bell' | 'clock' | 'lock';
}

const FEATURES: Feature[] = [
  { icon: 'coins', title: 'Money tracking', text: 'The mod reads your purse and bank while you play and the site turns it into history.', points: ['Purse, personal bank and co-op bank over time', 'Daily totals, a breakdown of where coins came from, and comparisons between days', 'Export everything as a CSV whenever you like'] },
  { icon: 'coop', title: 'Co-op view', text: 'See how your whole co-op is doing without anyone giving up more than they chose to.', points: ['Each member controls whether their coins are visible', 'Optional activity alerts when someone comes online', 'Works per SkyBlock profile'] },
  { icon: 'bazaar', title: 'Bazaar history', text: 'Prices and volume for every Bazaar product, kept long enough to see real trends.', points: ['Buy and sell price, spread and volume', 'A fresh snapshot every couple of hours', 'Watch the items you flip or farm'] },
  { icon: 'bell', title: 'Alerts and goals', text: 'Tell SkyStats what matters and get a message on Discord when it happens.', points: ['Price moves on any Bazaar item', 'Coin goals for you or your co-op', 'Choose which notifications you get'] },
  { icon: 'clock', title: 'Play sessions', text: 'The mod notices when you start and stop playing, so your history lines up with your day.', points: ['Sessions with start, end and coins gained', 'Optional labels like farming, mining or combat', 'Rare drop log with timestamps'] },
  { icon: 'lock', title: 'Private by default', text: 'Everything that shares your data starts switched off, and you can take it all back.', points: ['Public profile, leaderboards and co-op sharing are opt-in', 'Download everything we hold, as JSON', 'Delete data or your whole account in one click'] },
];

const STEPS = [
  { title: 'Install the mod', text: 'Add SkyStats to Fabric on Minecraft 26.2 or newer. It takes a minute and the download page walks you through it.', cta: { label: 'Open the download page', href: '/download' } },
  { title: 'Link your account', text: 'Sign in with Discord, then type the short code the site shows into the game with /skystats link. That proves the Minecraft account is yours.' },
  { title: 'Just play', text: 'The mod records your coins in the background while you play SkyBlock. Nothing to press, nothing to remember.' },
  { title: 'Look at your numbers', text: 'Open skystats.cc for charts and totals, or use the Discord bot for quick answers without leaving chat.' },
];

const BOT = [
  { cmd: '/me', text: 'Your numbers, in chat' },
  { cmd: '/bz', text: 'Bazaar price for any item' },
  { cmd: '/alerts', text: 'Set up and manage alerts' },
  { cmd: '/whois', text: 'Find the Minecraft name behind a Discord user, if they chose to share it' },
];

function FeatureIcon({ name }: { name: Feature['icon'] }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (name) {
    case 'coins':
      return <svg {...common}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></svg>;
    case 'coop':
      return <svg {...common}><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.4" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.3c3.3-.5 6 1.3 6 4.7" /></svg>;
    case 'bazaar':
      return <svg {...common}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>;
    case 'bell':
      return <svg {...common}><path d="M6 17V11a6 6 0 1112 0v6l1.5 2h-15zM10 21h4" /></svg>;
    case 'clock':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    default:
      return <svg {...common}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 118 0v3" /></svg>;
  }
}

/** A stylised preview of the money chart. Example data, not anyone's account. */
function Preview() {
  const line = 'M0,150 L40,142 L80,146 L120,118 L160,124 L200,92 L240,98 L280,70 L320,78 L360,48 L400,56';
  return (
    <div className="home-preview" aria-hidden="true">
      <div className="hp-top">
        <span className="hp-chip">Example</span>
        <span className="muted small">Purse + bank, last 30 days</span>
      </div>
      <div className="hp-number">
        <strong>48.2M</strong>
        <span className="hp-delta">+6.4M this week</span>
      </div>
      <svg viewBox="0 0 400 170" className="hp-chart" preserveAspectRatio="none">
        <defs>
          <linearGradient id="hpfill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity=".35" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L400,170 L0,170 Z`} fill="url(#hpfill)" className="hp-area" />
        <path d={line} className="hp-line" pathLength={1} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="hp-row">
        <div><span className="muted small">Farming</span><strong>3.1M</strong></div>
        <div><span className="muted small">Bazaar</span><strong>2.4M</strong></div>
        <div><span className="muted small">Other</span><strong>0.9M</strong></div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { account, pending, loading } = useSession();
  const signedOut = !loading && !account && !pending;
  return (
    <div className="wrap home">
      <div className="home-main">
        <section className="home-hero">
          <div className="home-hero-text">
            <span className="home-eyebrow">For Hypixel SkyBlock</span>
            <h1>Know where your coins go.</h1>
            <p className="lede">
              A Fabric mod and a website that track your purse, your co-op and the Bazaar while you play, so you can see what actually makes you money. The site is being rebuilt from the ground up, one piece at a time.
            </p>
            <Row>
              <Button size="lg" href="/download">Download the mod</Button>
              {signedOut && (
                <Button size="lg" variant="discord" href={api.discord.startUrl('login')}>
                  <DiscordIcon width={18} height={18} /> Continue with Discord
                </Button>
              )}
              <StoreButtons size="lg" />
            </Row>
            <ul className="home-facts" aria-label="Key facts">
              <li><DeviceIcon kind="mod" width={16} height={16} /> Fabric mod, Minecraft 26.2+</li>
              <li><DeviceIcon kind="browser" width={16} height={16} /> Works in any browser</li>
              <li><DiscordIcon width={16} height={16} /> Discord bot included</li>
            </ul>
          </div>
          <Preview />
        </section>

        <section aria-labelledby="feat-h" className="home-section">
          <Reveal>
            <h2 id="feat-h" className="home-h2">What SkyStats does</h2>
            <p className="muted home-sub">Everything below is built on data the mod sees in your own game, and you decide who else can see any of it.</p>
          </Reveal>
          <div className="feat-grid">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 70} className="feat">
                <span className="feat-icon"><FeatureIcon name={f.icon} /></span>
                <strong>{f.title}</strong>
                <p className="muted">{f.text}</p>
                <ul>
                  {f.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
              </Reveal>
            ))}
          </div>
        </section>

        <section aria-labelledby="how-h" className="home-section">
          <Reveal>
            <h2 id="how-h" className="home-h2">Up and running in a few minutes</h2>
          </Reveal>
          <ol className="how-list">
            {STEPS.map((s, i) => (
              <Reveal key={s.title} as="li" delay={i * 60} className="how-item">
                <span className="how-num" aria-hidden="true">{i + 1}</span>
                <div>
                  <strong>{s.title}</strong>
                  <p className="muted">{s.text}</p>
                  {s.cta && <Link href={s.cta.href}>{s.cta.label} &rarr;</Link>}
                </div>
              </Reveal>
            ))}
          </ol>
        </section>

        <section aria-labelledby="bot-h" className="home-section">
          <Reveal className="bot-band">
            <div>
              <h2 id="bot-h" className="home-h2"><DiscordIcon width={22} height={22} /> The Discord bot</h2>
              <p className="muted home-sub">Quick answers without leaving chat. Link your account once and the bot knows who you are.</p>
            </div>
            <ul className="bot-cmds">
              {BOT.map((b) => (
                <li key={b.cmd}><code>{b.cmd}</code><span className="muted">{b.text}</span></li>
              ))}
            </ul>
          </Reveal>
        </section>

        <Reveal as="section" className="home-cta">
          <div>
            <h2 className="home-h2">Ready to see your numbers?</h2>
            <p className="muted">Free to start. Pro and Max add extras like more Minecraft accounts on one Discord and a custom look.</p>
          </div>
          <Row>
            <Button size="lg" href="/download">Download the mod</Button>
            <Button size="lg" variant="secondary" href="/status">System status</Button>
          </Row>
        </Reveal>

        {signedOut && (
          <p className="muted small home-link">
            Already have the mod? <Link href="/link">Link your Minecraft account</Link>.
          </p>
        )}
      </div>

      <aside className="home-side" aria-label="Updates">
        <ChangelogCard />
        <SkyblockUpdatesCard />
      </aside>
    </div>
  );
}
