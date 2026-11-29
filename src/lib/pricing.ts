// The approved prices (pricing doc, 29 Nov 2026). Shown on the site; Stripe charges what the server's
// price IDs say, so keep the server's tiers.ts and Stripe prices in step with this file.
export const PRICES = {
  pro: { month: 2.99, year: 24.99 },
  max: { month: 5.99, year: 49.99 },
  guildLifetime: 24.99,
} as const;

/** Gift lengths: a fixed term that never renews */
export const GIFT_LENGTHS = [
  { key: '1m', label: '1 month', months: 1 },
  { key: '3m', label: '3 months', months: 3 },
  { key: '1y', label: '1 year', months: 12 },
] as const;
export type GiftLength = (typeof GIFT_LENGTHS)[number]['key'];

export function giftPrice(tier: 'pro' | 'max', len: GiftLength) {
  if (len === '1y') return PRICES[tier].year;
  return PRICES[tier].month * (len === '3m' ? 3 : 1);
}

export const gbp = (n: number) => (n === 0 ? '£0' : `£${n.toFixed(2)}`);

export const PLAN_FEATURES = {
  free: ['30 days of history', '1 price alert', 'Co-ops, groups, CSV export'],
  pro: ['1 year of history', 'All price alerts', 'Profile theme'],
  max: ['Unlimited history', 'Bazaar tools, API, webhooks', 'Your guild unlocked'],
} as const;
