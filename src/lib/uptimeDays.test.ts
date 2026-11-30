import { describe, expect, it } from 'vitest';
import { dailyBars, uptimeText } from './uptimeDays';

const now = new Date(2026, 10, 30, 14, 30).getTime();
const at = (daysAgo: number, h = 12) => new Date(2026, 10, 30 - daysAgo, h).toISOString();

describe('dailyBars', () => {
  it('makes one bar per day, oldest first, grey without data', () => {
    const bars = dailyBars([], 90, now);
    expect(bars).toHaveLength(90);
    expect(bars.every((b) => b.state === 'none')).toBe(true);
    expect(new Date(bars[89]!.start).getDate()).toBe(30);
  });

  it('marks days by their failed checks', () => {
    const bars = dailyBars(
      [
        { t: at(0), samples: 60, failed: 0 },
        { t: at(1), samples: 60, failed: 2 },
        { t: at(2), samples: 10, failed: 6 },
        { t: at(200), samples: 10, failed: 10 },
      ],
      90,
      now,
    );
    expect(bars[89]!.state).toBe('ok');
    expect(bars[88]!.state).toBe('slow');
    expect(bars[87]!.state).toBe('down');
    expect(bars[86]!.state).toBe('none');
    expect(uptimeText(bars)).toBe('93.85%');
  });

  it('lets the live state override today', () => {
    expect(dailyBars([{ t: at(0), samples: 5, failed: 0 }], 90, now, 'down')[89]!.state).toBe('down');
    expect(uptimeText(dailyBars([], 90, now))).toBeNull();
  });
});
