import type { Entitlement } from '@skystats/api-client';
import { useState } from 'react';
import { api } from '../../lib/api';
import { Badge, Button, Card, Notice } from '../../ui';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const NAME = { free: 'Free', pro: 'Pro', max: 'Max' } as const;

/** Your plan: what it is, when it renews or ends, and how to change it */
export function PlanCard({ plan }: { plan: Entitlement | null }) {
  const [error, setError] = useState<string | null>(null);
  const go = async (fn: () => Promise<{ url: string }>) => {
    setError(null);
    try {
      window.location.href = (await fn()).url;
    } catch {
      setError('That isn’t available right now.');
    }
  };
  if (!plan) return <Card title="Plan"><p className="muted">Loading…</p></Card>;
  const paid = plan.tier !== 'free';
  return (
    <Card title="Plan" action={<Badge tone={paid ? 'accent' : 'neutral'}>{NAME[plan.tier]}</Badge>}>
      {error && <Notice tone="bad">{error}</Notice>}
      {paid ? (
        <>
          <p className="muted small">
            {plan.status === 'comp' ? 'Given to you by SkyStats' : plan.cancelAtPeriodEnd ? 'Ends' : 'Renews'}
            {plan.currentPeriodEnd ? ` on ${dateFmt.format(new Date(plan.currentPeriodEnd))}.` : '.'}
          </p>
          {plan.status !== 'comp' && <Button onClick={() => void go(() => api.billing.portal())}>Manage billing</Button>}
        </>
      ) : (
        <>
          <p className="muted small">Pro and Max add themes, more history and more tools.</p>
          <div className="set-actions">
            <Button onClick={() => void go(() => api.billing.checkout('pro'))}>Get Pro</Button>
            <Button variant="secondary" onClick={() => void go(() => api.billing.checkout('max'))}>Get Max</Button>
          </div>
        </>
      )}
    </Card>
  );
}
