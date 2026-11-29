import type { HypixelStatus } from '@skystats/api-client';

export type ComponentState = 'operational' | 'degraded_performance' | 'major_outage' | 'unknown';
export interface ComponentRow {
  name: string;
  description?: string;
  status: ComponentState | string;
}

/** The worker polls Hypixel's status every minute; an old checkedAt means data collection has stalled. */
export function workerState(checkedAt: string | null | undefined, now = Date.now()): ComponentState {
  if (!checkedAt) return 'unknown';
  const age = now - new Date(checkedAt).getTime();
  if (age < 5 * 60_000) return 'operational';
  if (age < 15 * 60_000) return 'degraded_performance';
  return 'major_outage';
}

/** Overall banner: the worst state among SkyStats' own components */
export function overall(rows: ComponentRow[]): 'operational' | 'degraded' | 'outage' | 'unknown' {
  if (rows.some((r) => r.status === 'major_outage')) return 'outage';
  if (rows.some((r) => r.status === 'degraded_performance' || r.status === 'partial_outage')) return 'degraded';
  if (rows.length && rows.every((r) => r.status === 'operational')) return 'operational';
  return 'unknown';
}

export const BANNER = {
  operational: 'All systems operational',
  degraded: 'Some systems are degraded',
  outage: 'SkyStats is having an outage',
  unknown: 'Checking systems…',
} as const;

export function skystatsRows(input: { api: boolean | null; db: boolean | null; hypixel: HypixelStatus | null; hypixelFailed: boolean }, now = Date.now()): ComponentRow[] {
  const up = (v: boolean | null): ComponentState => (v === null ? 'unknown' : v ? 'operational' : 'major_outage');
  return [
    { name: 'Website', description: 'skystats.cc', status: 'operational' },
    { name: 'API', description: 'Used by the website, the mod and the Discord bot', status: up(input.api) },
    { name: 'Database', status: input.api === false ? 'unknown' : up(input.db) },
    {
      name: 'Data collection',
      description: 'Bazaar prices and Hypixel status, collected every minute',
      status: input.hypixelFailed ? 'unknown' : workerState(input.hypixel?.checkedAt, now),
    },
  ];
}
