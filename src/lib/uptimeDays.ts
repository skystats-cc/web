export type DayState = 'ok' | 'slow' | 'down' | 'none';
export interface Day {
  /** Local midnight of the day */
  start: number;
  state: DayState;
  samples: number;
  failed: number;
}

interface Bucket {
  t: string;
  samples: number;
  failed: number;
}

const DAY = 86_400_000;

function midnight(ms: number) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * One bar per day for the last `days` days, oldest first, from response-time probe buckets.
 * A day with no checks is 'none' (grey); any failed check makes it 'slow'; half or more failed makes it 'down'.
 * `today` overrides the last bar with the live state, so the newest bar matches what the page says now.
 */
export function dailyBars(buckets: Bucket[], days = 90, now = Date.now(), today?: DayState): Day[] {
  const first = midnight(now) - (days - 1) * DAY;
  const out: Day[] = Array.from({ length: days }, (_, i) => ({ start: midnight(first + i * DAY + DAY / 2), state: 'none' as DayState, samples: 0, failed: 0 }));
  for (const b of buckets) {
    const t = new Date(b.t).getTime();
    if (Number.isNaN(t) || t < first) continue;
    const i = Math.round((midnight(t) - first) / DAY);
    const d = out[i];
    if (!d) continue;
    d.samples += b.samples;
    d.failed += b.failed;
  }
  for (const d of out) {
    if (d.samples === 0) continue;
    d.state = d.failed === 0 ? 'ok' : d.failed * 2 >= d.samples ? 'down' : 'slow';
  }
  if (today && today !== 'none') out[out.length - 1]!.state = today;
  return out;
}

/** Share of checks that passed, as "99.93%", or null without checks */
export function uptimeText(bars: Day[]) {
  const samples = bars.reduce((s, d) => s + d.samples, 0);
  if (!samples) return null;
  const failed = bars.reduce((s, d) => s + d.failed, 0);
  const pct = ((samples - failed) / samples) * 100;
  return `${pct === 100 ? '100' : pct.toFixed(2)}%`;
}
