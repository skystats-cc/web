import { useId, useMemo, useRef, useState } from 'react';

export interface StepSeries {
  name: string;
  /** CSS colour, a variable is fine: var(--accent) */
  color: string;
  points: { t: number; v: number | null }[];
  dashed?: boolean;
}

interface Props {
  series: StepSeries[];
  height?: number;
  /** Format a value for the tooltip */
  format?: (v: number) => string;
  /** Format a time for the tooltip and axis */
  formatTime?: (t: number) => string;
  label: string;
  /** Start the y axis at zero (default) or at the lowest value */
  fromZero?: boolean;
  /** Blur the plot behind a plan gate */
  dim?: boolean;
}

/**
 * The one chart: straight lines only (steps, never curves), with a hover line and details.
 * Values hold flat until the next point, so a step shows exactly when something changed.
 */
export function StepChart({ series, height = 200, format = String, formatTime = (t) => new Date(t).toLocaleString('en-GB'), label, fromZero = true, dim }: Props) {
  const W = 960;
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const clip = useId();

  const { t0, t1, lo, hi, times } = useMemo(() => {
    const all = series.flatMap((s) => s.points);
    const vals = all.map((p) => p.v).filter((v): v is number => v !== null);
    const ts = all.map((p) => p.t);
    const min = vals.length ? Math.min(...vals) : 0;
    const max = vals.length ? Math.max(...vals) : 1;
    const lo = fromZero ? Math.min(0, min) : min;
    const hi = max === lo ? lo + 1 : max + (max - lo) * 0.12;
    return { t0: ts.length ? Math.min(...ts) : 0, t1: ts.length ? Math.max(...ts) : 1, lo, hi, times: [...new Set(ts)].sort((a, b) => a - b) };
  }, [series, fromZero]);

  const x = (t: number) => (t1 === t0 ? W : ((t - t0) / (t1 - t0)) * W);
  const y = (v: number) => height - ((v - lo) / (hi - lo)) * height;
  const path = (s: StepSeries) => {
    let d = '';
    let prevY: number | null = null;
    for (const p of s.points) {
      if (p.v === null) {
        prevY = null;
        continue;
      }
      const px = x(p.t).toFixed(1);
      const py = y(p.v).toFixed(1);
      d += prevY === null ? `M${px} ${py}` : `H${px}V${py}`;
      prevY = Number(py);
    }
    return d ? `${d}H${W}` : '';
  };
  const valueAt = (s: StepSeries, t: number) => {
    let v: number | null = null;
    for (const p of s.points) if (p.t <= t) v = p.v;
    return v;
  };

  const onMove = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !times.length) return;
    const t = t0 + ((clientX - r.left) / r.width) * (t1 - t0);
    let best = times[0]!;
    for (const tt of times) if (tt <= t) best = tt;
    setHover(best);
  };

  const hx = hover === null ? null : (x(hover) / W) * 100;
  return (
    <div className={`ui-chart ${dim ? 'dim' : ''}`}>
      <div
        ref={box}
        className="ui-chart-plot"
        style={{ height }}
        onMouseMove={(e) => onMove(e.clientX)}
        onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => onMove(e.touches[0]!.clientX)}
        onTouchMove={(e) => onMove(e.touches[0]!.clientX)}
      >
        <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label={label}>
          <defs>
            <clipPath id={clip}>
              <rect x="0" y="-4" width={W} height={height + 8} />
            </clipPath>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={W} y1={height * f} y2={height * f} className="ui-chart-grid" vectorEffect="non-scaling-stroke" />
          ))}
          <g clipPath={`url(#${clip})`}>
            {series.map((s) => (
              <path key={s.name} d={path(s)} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dashed ? '6 4' : undefined} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        </svg>
        {hover !== null && hx !== null && (
          <>
            <span className="ui-chart-cursor" style={{ left: `${hx}%` }} aria-hidden />
            <div className={`ui-chart-tip ${hx > 70 ? 'left' : ''}`} style={{ left: `${hx}%` }} role="status">
              <strong>{formatTime(hover)}</strong>
              {series.map((s) => {
                const v = valueAt(s, hover);
                return (
                  <span key={s.name}>
                    <i style={{ background: s.color }} />
                    {series.length > 1 && s.name}
                    <b>{v === null ? '—' : format(v)}</b>
                  </span>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
