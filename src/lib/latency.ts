/** Summary of response-time samples in milliseconds */
export function latencyStats(samples: number[]) {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const p = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
  return { last: samples[samples.length - 1]!, avg: Math.round(samples.reduce((s, v) => s + v, 0) / samples.length), p95: p(0.95), min: sorted[0]!, max: sorted[sorted.length - 1]! };
}

/** SVG path for a sparkline of samples inside width × height (0 at the bottom) */
export function sparkPath(samples: number[], width: number, height: number, max = Math.max(...samples, 1)) {
  if (samples.length === 0) return '';
  const step = samples.length > 1 ? width / (samples.length - 1) : 0;
  return samples
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(height - (Math.min(v, max) / max) * height).toFixed(1)}`)
    .join(' ');
}
