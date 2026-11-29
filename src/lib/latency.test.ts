import { describe, expect, it } from 'vitest';
import { latencyStats, sparkPath } from './latency';

describe('latency', () => {
  it('summarises samples', () => {
    expect(latencyStats([])).toBeNull();
    expect(latencyStats([100, 50, 150])).toEqual({ last: 150, avg: 100, p95: 150, min: 50, max: 150 });
  });
  it('draws a sparkline inside the box', () => {
    expect(sparkPath([0, 100], 100, 20)).toBe('M0.0,20.0 L100.0,0.0');
    expect(sparkPath([], 100, 20)).toBe('');
  });
});
