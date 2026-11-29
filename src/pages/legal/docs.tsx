import type { ReactNode } from 'react';
import { LEGAL } from '../../lib/legal';
import { Link } from '../../lib/router';
import { PRICES, gbp } from '../../lib/pricing';

export interface LegalSection {
  id: string;
  /** Short label for the "on this page" list */
  toc: string;
  title: string;
  body: ReactNode;
}
export interface LegalDoc {
  slug: string;
  title: string;
  lede: string;
  summary: ReactNode;
  sections: LegalSection[];
  footer?: ReactNode;
}

const NAME = LEGAL.controllerName;
const EMAIL = LEGAL.contactEmail;
const ADDRESS = LEGAL.postalAddress;

function Table({ head, rows }: { head?: string[]; rows: ReactNode[][] }) {
  return (
    <div className="lg-table">
      <table>
        {head && (
          <thead>
            <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
          </thead>
        )}
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
const tldr = (items: ReactNode[]) => (
  <>
    <h2 className="lg-tldr-h">TL;DR</h2>
    <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
  </>
);

export const DOCS: LegalDoc[] = [
  {
    slug: 'terms-of-use',
    title: 'Terms of Use',
    lede: 'Using the site, the mod and the Discord bot. Paid plans: see Terms of Service.',
    summary: tldr([
      'Your SkyStats account is tied to your Minecraft account.',
      'Don’t use SkyStats to break Hypixel rules, harass players or attack the service.',
      'Data can be late or wrong. Prices are estimates, not advice.',
      'Not affiliated with Hypixel, Mojang or Microsoft.',
    ]),
    sections: [
      { id: 'who', toc: 'who we are', title: 'Who we are', body: <p>These terms are between you and {NAME} ({ADDRESS}, {EMAIL}), who runs SkyStats.cc. NOT AN OFFICIAL MINECRAFT SERVICE. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.</p> },
      { id: 'account', toc: 'your account', title: 'Your account', body: <p>You sign in by linking a Minecraft account you own. You can link more than one; each belongs to one SkyStats login. Keep your devices secure, and sign out of any you don’t recognise in Settings. If you’re under 18, check with a parent or carer before buying anything.</p> },
      {
        id: 'fair-use',
        toc: 'fair use',
        title: 'Fair use',
        body: (
          <>
            <ul>
              <li>No breaking Hypixel’s rules with SkyStats data or the mod.</li>
              <li>No harassing, stalking or tracking other players.</li>
              <li>No scraping, overloading or attacking the service, and no sharing API keys.</li>
              <li>No pairing codes run on someone else’s behalf.</li>
            </ul>
            <p>We may suspend accounts that do these things, and we’ll tell you why.</p>
          </>
        ),
      },
      { id: 'posts', toc: 'things you post', title: 'Things you post', body: <p>Notes, custom methods, profile text and votes stay yours. You let us store and show them where you chose to share them. Don’t post anything illegal, hateful or someone else’s personal data.</p> },
      { id: 'service', toc: 'the service', title: 'The service', body: <p>SkyStats depends on Hypixel, Mojang and the mod, so data can be late, missing or wrong. Prices and estimates are information only. We may change or remove features.</p> },
      { id: 'responsibility', toc: 'our responsibility', title: 'Our responsibility', body: <p>Nothing here limits your rights under UK consumer law, or our responsibility for death or injury caused by negligence, or for fraud. Otherwise we’re responsible for foreseeable losses caused by us breaking these terms, up to what you’ve paid us in the last 12 months.</p> },
      { id: 'law', toc: 'leaving, the law', title: 'Leaving, and the law', body: <p>Delete your account any time in <Link href="/settings#danger">Settings › Danger zone</Link>. These terms follow the law of England and Wales; if you live in Scotland or Northern Ireland you can also use your local courts.</p> },
    ],
    footer: <>Questions: {EMAIL}</>,
  },
  {
    slug: 'terms-of-service',
    title: 'Terms of Service',
    lede: 'Paid plans, billing and refunds. Adds to the Terms of Use.',
    summary: tldr([
      'Monthly or yearly. Cancel any time and keep it until the period ends.',
      'Guild is a one-off payment, not a subscription.',
      'Full refund if you cancel within 14 days.',
      'Prices include VAT. Stripe handles your card.',
    ]),
    sections: [
      {
        id: 'plans',
        toc: 'plans',
        title: 'Plans',
        body: (
          <Table
            head={['plan', 'price', 'history', 'includes']}
            rows={[
              ['Free', '£0', '30 days', '1 price alert, co-ops, groups, CSV export'],
              ['Pro', `${gbp(PRICES.pro.month)}/mo or ${gbp(PRICES.pro.year)}/yr`, '1 year', 'All alerts, profile theme'],
              ['Max', `${gbp(PRICES.max.month)}/mo or ${gbp(PRICES.max.year)}/yr`, 'Unlimited', 'Bazaar tools, API keys, webhooks, Guild included'],
              ['Guild', `${gbp(PRICES.guildLifetime)} once`, 'Lifetime', 'Guild dashboard for one Hypixel guild, free for every member'],
            ]}
          />
        ),
      },
      { id: 'paying', toc: 'paying, renewing', title: 'Paying and renewing', body: <p>Plans start when you pay and renew monthly or yearly until you cancel. The price at checkout is the total. We’ll tell you before any price change, and you can cancel before it applies.</p> },
      {
        id: 'cancel',
        toc: 'cancelling, refunds',
        title: 'Cancelling and refunds',
        body: (
          <ul>
            <li>Cancel any time in <Link href="/settings#plan">Settings › Plan</Link>. Paid features last until the end of the period you paid for.</li>
            <li><strong>14-day right to cancel:</strong> cancel within 14 days of buying for a full refund.</li>
            <li>If a change makes your plan meaningfully worse, you can cancel and get the unused part back.</li>
          </ul>
        ),
      },
      { id: 'failed', toc: 'failed payments', title: 'Failed payments and downgrades', body: <p>If a payment fails, paid features stay on for 7 days, then you move to Free. Moving to a lower plan hides history older than it keeps for 30 days, then deletes it.</p> },
      { id: 'codes', toc: 'gift, creator codes', title: 'Gift codes and creator codes', body: <p>Gift codes last 2 years from purchase and can’t be swapped for cash. A creator code at checkout gives that creator a share; it doesn’t change your price.</p> },
    ],
    footer: <>Billing questions: {EMAIL}</>,
  },
  {
    slug: 'privacy-notice',
    title: 'Privacy notice',
    lede: `UK GDPR · updated ${LEGAL.lastUpdated}`,
    summary: tldr([
      'You sign in with Discord. We keep your Discord id and name, and once you link Minecraft, your Minecraft name, SkyBlock profiles and the coins the mod sees.',
      'Anything that shows your data to others is off until you turn it on.',
      'No selling data, no ads, no profiling.',
      <>Download or delete everything any time in <Link href="/settings#data">Settings</Link>.</>,
    ]),
    sections: [
      { id: 'controller', toc: 'who we are', title: 'Who we are', body: <p>{NAME} is the data controller. Contact {EMAIL}, {ADDRESS}. ICO registration {LEGAL.icoRegistration}. Our server is in the UK.</p> },
      {
        id: 'collect',
        toc: 'what we collect',
        title: 'What we collect',
        body: (
          <Table
            head={['data', 'why', 'basis']}
            rows={[
              ['Discord id, username and avatar (never your email or servers)', 'Create your account and sign you in', 'Contract'],
              ['Minecraft UUID and username, once you link', 'Prove the account is yours and track it', 'Contract'],
              ['Coins, bank, SkyBlock XP from the mod', 'Your money history', 'Contract'],
              ['SkyBlock profiles and co-op members', 'Group your co-op', 'Contract / LI'],
              ['Play sessions and rare drops', 'Session and drop history', 'Contract'],
              ['Inventory item counts', 'Value your inventory (we keep the total only)', 'Contract'],
              ['Activity labels', 'Only if you turn them on', 'Consent'],
              ['Alerts, goals, notes, custom methods', 'Those features', 'Contract'],
              ['Plan and Stripe customer id', 'What you paid for', 'Contract / legal'],
              ['IP address and request logs', 'Security and rate limits', 'LI'],
            ]}
          />
        ),
      },
      {
        id: 'share',
        toc: 'who we share with',
        title: 'Who we share with',
        body: (
          <>
            <ul>
              <li><strong>Stripe</strong>: payments.</li>
              <li><strong>Cloudflare</strong>: carries and protects traffic.</li>
              <li><strong>Mojang, Hypixel</strong>: account check and profile lookups.</li>
              <li><strong>Discord</strong>: confirms who you are when you sign in.</li>
              <li><strong>mc-heads.net</strong>: player head pictures (sees your IP).</li>
              <li><strong>SkyStats staff</strong>: support and safety; every look is logged.</li>
            </ul>
            <p>Transfers outside the UK use the UK–US data bridge or the ICO’s IDTA.</p>
          </>
        ),
      },
      {
        id: 'keep',
        toc: 'how long',
        title: 'How long we keep it',
        body: (
          <Table
            rows={[
              ['Money history, sessions, drops', 'Free 30 days · Pro 1 year · Max until deleted'],
              ['Notifications', '90 days'],
              ['Your account (Discord), with or without Minecraft', 'Until you delete it'],
              ['Linked Minecraft accounts', 'Until you unlink or delete'],
              ['Browser / mod sign-ins', '30 / 90 days'],
              ['Request logs', 'Up to 30 days'],
              ['Billing records (Stripe)', '6 years (UK tax law)'],
              ['Backups', 'Up to 30 days'],
            ]}
          />
        ),
      },
      { id: 'rights', toc: 'your rights', title: 'Your rights', body: <p>See, correct, download or delete your data, or object to how we use it. Download and delete are instant in <Link href="/settings#data">Settings</Link>; anything else, email {EMAIL} and we reply within a month. You can complain to the <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noreferrer">ICO</a>.</p> },
      { id: 'children', toc: 'children', title: 'Children', body: <p>Many players are under 18, so privacy is high by default, with no profiling and no ads. Under 13? A parent or carer should set SkyStats up with you.</p> },
    ],
  },
  {
    slug: 'cookies',
    title: 'Cookies',
    lede: 'Only cookies needed to sign you in. No tracking.',
    summary: (
      <p className="lg-zero">
        <span>0</span>
        <span>analytics, advertising or tracking cookies. If that ever changes, we ask first, so there’s no cookie banner.</span>
      </p>
    ),
    sections: [
      {
        id: 'set',
        toc: 'cookies we set',
        title: 'Cookies we set',
        body: (
          <Table
            head={['name', 'purpose', 'lasts', 'type']}
            rows={[
              ['ss_session', 'Keeps you signed in', '30 days', 'necessary'],
              ['ss_oauth', 'Checks a Discord sign-in came from this browser', '10 minutes', 'necessary'],
              ['ss_pending', 'Holds a Discord sign-up until you link Minecraft', '30 days', 'necessary'],
            ]}
          />
        ),
      },
      {
        id: 'browser',
        toc: 'saved in your browser',
        title: 'Saved in your browser',
        body: (
          <>
            <p>Not cookies, and never sent to us. Clear them any time in your browser.</p>
            <div className="lg-chips">
              {['theme and mode', 'chart colours', 'number style', 'animations on/off', 'sidebar layout', 'last session refresh', 'offline site files'].map((c) => <span key={c}>{c}</span>)}
            </div>
          </>
        ),
      },
      { id: 'third', toc: 'third parties', title: 'Third parties', body: <p>Cloudflare may set a security cookie when it checks for bots. Stripe sets its own on its checkout page. Both are covered in the <Link href="/legal/privacy-notice">privacy notice</Link>.</p> },
    ],
    footer: <>Questions: {EMAIL}</>,
  },
];
