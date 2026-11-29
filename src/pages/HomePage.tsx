import { ChangelogCard, SkyblockUpdatesCard } from '../components/SideFeeds';
import { StoreButtons } from '../components/StoreButtons';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';

const COMING = [
  { title: 'Money tracking', text: 'Your purse and bank over time, recorded by the mod while you play.' },
  { title: 'Co-op view', text: 'See how your whole co-op is doing, with each member’s own privacy settings respected.' },
  { title: 'Bazaar history', text: 'Prices and volume for every product, kept for the long run.' },
  { title: 'Alerts', text: 'A message on Discord when a price moves or your co-op hits a goal.' },
];

const STEPS = [
  { title: 'Install the mod', text: 'Fabric, Minecraft 26.2 or newer.' },
  { title: 'Play SkyBlock', text: 'The mod records your coins in the background.' },
  { title: 'See your numbers', text: 'Charts and stats on skystats.cc.' },
];

export function HomePage() {
  const { account, pending, loading } = useSession();
  const signedOut = !loading && !account && !pending;
  return (
    <div className="wrap home">
      <div className="home-main">
        <section className="home-hero">
          <h1>SkyBlock money tracking, done properly.</h1>
          <p className="lede">
            A Fabric mod and a website that track your coins, your co-op and the bazaar. We&rsquo;re rebuilding it from the ground up.
          </p>
          <div className="row">
            <Link href="/download" className="button big">
              Download the mod
            </Link>
            {signedOut && (
              <a className="button big ghost" href={api.discord.startUrl('login')}>
                Continue with Discord
              </a>
            )}
            <StoreButtons />
          </div>
        </section>

        <section aria-labelledby="coming-h">
          <h2 id="coming-h" className="section-title">What&rsquo;s coming</h2>
          <div className="feature-grid">
            {COMING.map((f) => (
              <div key={f.title} className="card feature">
                <span className="chip soon">Coming soon</span>
                <strong>{f.title}</strong>
                <p className="muted small">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="how-h">
          <h2 id="how-h" className="section-title">How it works</h2>
          <ol className="steps-row">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card">
                <span className="step-num" aria-hidden>{i + 1}</span>
                <strong>{s.title}</strong>
                <p className="muted small">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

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
