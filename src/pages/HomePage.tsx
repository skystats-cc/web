import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { Button } from '../ui';

const FEATURES = [
  { title: 'Money history', text: 'Every coin, by hour, day and session. See what you earned, not just what you have.' },
  { title: 'Co-ops and groups', text: 'See who’s pulling their weight, and race your friends on a shared leaderboard.' },
  { title: 'Private by default', text: 'Nothing is public until you turn it on. Download or delete everything any time.' },
];

/** / Landing: what SkyStats is, then sign in with Discord. Signed in, the buttons go to your dashboard. */
export function HomePage() {
  const { account, pending } = useSession();
  return (
    <main className="wrap landing">
      <section className="ld-hero">
        <div className="ld-text">
          <span className="ld-kicker">Hypixel SkyBlock · Fabric mod</span>
          <h1>Know exactly where your coins come from.</h1>
          <p>SkyStats tracks your purse, bank and drops while you play, then shows you what’s actually making money.</p>
          <div className="ui-row">
            {account ? (
              <Button size="lg" href="/dashboard">Open your dashboard</Button>
            ) : pending ? (
              <Button size="lg" href="/link">Link Minecraft</Button>
            ) : (
              <Button size="lg" variant="discord" href={api.discord.startUrl('login')}>Sign in with Discord</Button>
            )}
            <Button size="lg" variant="secondary" href="#how">See how it works</Button>
          </div>
          {!account && <span className="muted small">Free. Link your Minecraft account whenever you’re ready.</span>}
        </div>
        <ExampleChart />
      </section>

      <section id="how" className="ld-features" aria-label="What you get">
        {FEATURES.map((f) => (
          <div key={f.title}>
            <strong>{f.title}</strong>
            <span>{f.text}</span>
          </div>
        ))}
      </section>

      <section className="ld-cta">
        <span>
          <strong>Ready when you are.</strong>
          <span className="muted small">Grab the mod now. Tracking starts once you link it to your account.</span>
        </span>
        <Button size="lg" href="/download" className="ld-cta-btn">Download the mod</Button>
      </section>
    </main>
  );
}

/** Example money chart (not anyone's account): straight steps, one hover point */
function ExampleChart() {
  return (
    <figure className="ld-chart" aria-label="Example of the money chart">
      <div className="ld-chart-head">
        <span>
          <span className="muted small">Today · example</span>
          <span className="ld-chart-num">+18.2M</span>
        </span>
        <span className="ld-ranges" aria-hidden>
          <span className="on">1D</span>
          <span>7D</span>
          <span>30D</span>
        </span>
      </div>
      <div className="ld-chart-plot">
        <svg viewBox="0 0 400 160" width="100%" height="160" role="img" aria-label="Coins climbing in steps through the day">
          <line x1="0" y1="40" x2="400" y2="40" className="grid" />
          <line x1="0" y1="90" x2="400" y2="90" className="grid" />
          <line x1="0" y1="140" x2="400" y2="140" className="grid" />
          <path d="M0 140 H40 V128 H90 V118 H120 V96 H170 V100 H210 V74 H250 V70 H290 V48 H330 V44 H360 V26 H400" className="line" />
          <line x1="290" y1="10" x2="290" y2="150" className="cursor" />
          <circle cx="290" cy="48" r="4" className="point" />
        </svg>
        <div className="ld-tip" aria-hidden>
          <strong>15:40 · +2.1M</strong>
          <span>Garden, 40 min</span>
        </div>
      </div>
    </figure>
  );
}
