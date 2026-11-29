import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { ICONS } from '../components/nav';
import { useAccountTheme } from '../lib/accountTheme';
import { api } from '../lib/api';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';
import { billingApi } from '../lib/social2';
import { GIFT_LENGTHS, PLAN_FEATURES, PRICES, gbp, giftPrice, type GiftLength } from '../lib/pricing';
import { Button, JumpList, Notice, Pills, useToast } from '../ui';

type Tier = 'free' | 'pro' | 'max';
const NAME: Record<Tier, string> = { free: 'Free', pro: 'Pro', max: 'Max' };
const RANK: Record<Tier, number> = { free: 0, pro: 1, max: 2 };
const SECTIONS = [
  { id: 'subs', label: 'Subscriptions' },
  { id: 'once', label: 'One-time' },
  { id: 'gift', label: 'Gift' },
  { id: 'redeem', label: 'Redeem' },
];

/** /upgrade: four separate sections. Subscriptions, one-time guild unlock, gift a plan, redeem a code. */
export function UpgradePage() {
  const { account } = useSession();
  const { tier } = useAccountTheme();
  const toast = useToast();
  const [yearly, setYearly] = useState(false);
  const [giftTier, setGiftTier] = useState<'pro' | 'max'>('pro');
  const [giftLen, setGiftLen] = useState<GiftLength>('1y');
  const [giftTo, setGiftTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('gift') !== 'success') return;
    window.history.replaceState(null, '', '/upgrade#gift');
    toast('Gift bought. The code is in your SkyStats inbox.');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = () => (window.location.href = api.discord.startUrl('login'));
  const go = async (key: string, fn: () => Promise<{ url: string }>) => {
    if (!account) return signIn();
    setError(null);
    setBusy(key);
    try {
      window.location.href = (await fn()).url;
    } catch {
      setError('Payments aren’t available right now. Try again in a minute.');
      setBusy(null);
    }
  };
  const redeem = async () => {
    if (!account) return signIn();
    const c = code.trim().toUpperCase();
    if (!c) return;
    setBusy('redeem');
    setError(null);
    try {
      const r = await api.billing.redeem(c);
      setCode('');
      toast(`Redeemed: you're on ${NAME[r.tier]}`);
    } catch {
      setError('That code didn’t work. Check it and try again.');
    } finally {
      setBusy(null);
    }
  };

  const plans: Tier[] = ['free', 'pro', 'max'];
  const cta = (p: Tier) => {
    if (p === tier) return <Button variant="secondary" disabled>Your plan</Button>;
    if (p === 'free') return <Button variant="secondary" disabled>{RANK[tier] > 0 ? 'Included' : 'Your plan'}</Button>;
    if (RANK[p] < RANK[tier]) return <Button variant="secondary" href="/settings#plan">Manage plan</Button>;
    return (
      <Button variant={p === 'pro' ? 'gold' : 'secondary'} disabled={busy === p} onClick={() => void go(p, () => api.billing.checkout(p, yearly ? 'year' : 'month'))}>
        {busy === p ? 'Opening checkout…' : `Get ${NAME[p]}`}
      </Button>
    );
  };

  return (
    <main className="wrap upgrade">
      <header className="up-head">
        <h1 className="page-title">Upgrade</h1>
        <JumpList variant="pills" items={SECTIONS} />
      </header>
      {error && <Notice tone="bad">{error}</Notice>}

      <section id="subs" aria-labelledby="subs-h" className="up-section">
        <div className="up-section-head">
          <div>
            <h2 id="subs-h">Subscriptions</h2>
            <p className="muted small">Renews automatically. Cancel any time, full refund within 14 days.</p>
          </div>
          <Pills label="Billing period" value={yearly ? 'year' : 'month'} onChange={(v) => setYearly(v === 'year')} options={[{ key: 'month', label: 'Monthly' }, { key: 'year', label: 'Yearly · 30% off' }]} />
        </div>
        <div className="up-plans">
          {plans.map((p) => {
            const price = p === 'free' ? 0 : PRICES[p][yearly ? 'year' : 'month'];
            return (
              <div key={p} className={`up-plan ${p === 'pro' ? 'hi' : ''}`}>
                <h3 className={p === 'free' ? '' : 'gold-text'}>{NAME[p]}</h3>
                <div className="up-price">
                  <span>{gbp(price)}</span>
                  {p !== 'free' && <span className="muted">{yearly ? '/ year' : '/ month'}</span>}
                </div>
                <ul className="up-features">
                  {PLAN_FEATURES[p].map((f) => (
                    <li key={f}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <div className="up-cta">{cta(p)}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="once" aria-labelledby="once-h" className="up-section">
        <div>
          <h2 id="once-h">One-time</h2>
          <p className="muted small">Pay once, keep it. Nothing renews.</p>
        </div>
        <div className="up-once">
          <span className="up-once-icon"><Icon d={ICONS.guild} size={22} /></span>
          <div className="up-once-text">
            <strong className="gold-text">Guild unlock · lifetime</strong>
            <span>The guild dashboard, free for every member, for good. It stays if the Guild Master changes.</span>
            <span className="muted small">Already have Max? Your guild is unlocked while it’s active, if you’re the Guild Master.</span>
          </div>
          <div className="up-once-buy">
            <span className="up-price small"><span>{gbp(PRICES.guildLifetime)}</span><span className="muted">once</span></span>
            <Button variant="secondary" href="/guild">Choose a guild</Button>
          </div>
        </div>
      </section>

      <div className="up-pair">
        <section id="gift" aria-labelledby="gift-h" className="up-box up-gift">
          <div>
            <h2 id="gift-h">Gift a plan</h2>
            <p className="muted small">A fixed length that never renews. You get a code to send.</p>
          </div>
          <div className="up-gift-opts">
            <div className="up-opt">
              <span className="muted small">Plan</span>
              <Pills label="Gift plan" value={giftTier} onChange={setGiftTier} options={[{ key: 'pro', label: 'Pro' }, { key: 'max', label: 'Max' }]} />
            </div>
            <div className="up-opt">
              <span className="muted small">Length</span>
              <Pills label="Gift length" value={giftLen} onChange={setGiftLen} options={GIFT_LENGTHS.map((l) => ({ key: l.key, label: l.label }))} />
            </div>
          </div>
          <label className="ui-field up-gift-to">
            <span className="muted small">Send to (optional)</span>
            <input value={giftTo} maxLength={16} pattern="[A-Za-z0-9_]{1,16}" placeholder="Minecraft name" autoComplete="off" spellCheck={false} onChange={(e) => setGiftTo(e.target.value.replace(/[^A-Za-z0-9_]/g, ''))} />
            <span className="muted small">If they’re on SkyStats they get the code too. You always get it.</span>
          </label>
          <div className="up-gift-foot">
            <span className="up-price small">
              <span>{gbp(giftPrice(giftTier, giftLen))}</span>
              <span className="muted">{NAME[giftTier]} for {GIFT_LENGTHS.find((l) => l.key === giftLen)?.label}, one payment</span>
            </span>
            <Button
              disabled={busy === 'gift'}
              onClick={() =>
                void go('gift', async () => {
                  const r = await billingApi.gift(giftTier, GIFT_LENGTHS.find((l) => l.key === giftLen)!.months, giftTo.trim() || undefined);
                  if (!r) throw new Error('gift');
                  return r;
                })
              }
            >
              {busy === 'gift' ? 'Opening checkout…' : 'Buy gift'}
            </Button>
          </div>
        </section>

        <section id="redeem" aria-labelledby="redeem-h" className="up-box up-redeem">
          <div>
            <h2 id="redeem-h">Redeem a code</h2>
            <p className="muted small">Got a gift or promo code? It’s added to your account straight away.</p>
          </div>
          <form
            className="up-redeem-form"
            onSubmit={(e) => {
              e.preventDefault();
              void redeem();
            }}
          >
            <input aria-label="Code" placeholder="XXXX-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} />
            <Button type="submit" disabled={busy === 'redeem' || !code.trim()}>{busy === 'redeem' ? 'Redeeming…' : 'Redeem'}</Button>
          </form>
          <span className="muted small">If you already pay, gift time is added after your current period ends.</span>
        </section>
      </div>

      <footer className="up-foot muted small">
        <span>No ads · Prices include VAT · Payments by Stripe</span>
        <span className="grow" />
        <Link href="/legal/terms-of-service">Terms of Service</Link>
      </footer>
    </main>
  );
}
