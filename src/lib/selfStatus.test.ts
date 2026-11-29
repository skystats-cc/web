import { describe, expect, it } from 'vitest';
import { overall, skystatsRows, workerState } from './selfStatus';

const now = Date.parse('2026-11-29T12:00:00Z');
const ago = (min: number) => new Date(now - min * 60_000).toISOString();

describe('SkyStats status', () => {
  it('rates data collection by how fresh the last Hypixel check is', () => {
    expect(workerState(ago(1), now)).toBe('operational');
    expect(workerState(ago(10), now)).toBe('degraded_performance');
    expect(workerState(ago(30), now)).toBe('major_outage');
    expect(workerState(null, now)).toBe('unknown');
  });

  it('picks the worst component for the banner', () => {
    const hypixel = { indicator: 'none' as const, description: '', components: [], incidents: [], checkedAt: ago(1) };
    expect(overall(skystatsRows({ api: true, db: true, hypixel, hypixelFailed: false }, now))).toBe('operational');
    expect(overall(skystatsRows({ api: true, db: true, hypixel: { ...hypixel, checkedAt: ago(10) }, hypixelFailed: false }, now))).toBe('degraded');
    expect(overall(skystatsRows({ api: false, db: null, hypixel: null, hypixelFailed: true }, now))).toBe('outage');
  });
});
