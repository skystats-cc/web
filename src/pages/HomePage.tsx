import { ChangelogCard, SkyblockUpdatesCard } from '../components/SideFeeds';
import { StoreButtons } from '../components/StoreButtons';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';
import { Badge, Button, Card, Row, Section } from '../ui';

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
          <Row>
            <Button size="lg" href="/download">Download the mod</Button>
            {signedOut && (
              <Button size="lg" variant="secondary" href={api.discord.startUrl('login')}>
                Continue with Discord
              </Button>
            )}
            <StoreButtons size="lg" />
          </Row>
        </section>

        <Section title="What’s coming" id="coming-h">
          <div className="feature-grid">
            {COMING.map((f) => (
              <Card key={f.title} className="feature">
                <Badge tone="brand">Coming soon</Badge>
                <strong>{f.title}</strong>
                <p className="muted small">{f.text}</p>
              </Card>
            ))}
          </div>
        </Section>

        <Section title="How it works" id="how-h">
          <ol className="steps-row">
            {STEPS.map((s, i) => (
              <li key={s.title} className="ui-card">
                <span className="step-num" aria-hidden>{i + 1}</span>
                <strong>{s.title}</strong>
                <p className="muted small">{s.text}</p>
              </li>
            ))}
          </ol>
        </Section>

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
