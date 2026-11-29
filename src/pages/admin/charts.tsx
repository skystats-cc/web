import { useId } from 'react';
import { sparkPath } from '../../lib/latency';

// Small SVG charts for the admin area. Colours come from CSS variables so every theme and the
// colour-blind palette restyle them, and every chart has a text summary for screen readers.

const nf = new Intl.NumberFormat('en-GB');
export const num = (n: number) => nf.format(Math.round(n));

export interface DayPoint {
  day: string; // YYYY-MM-DD
  v: number;
}
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** One bar per day, with the value on hover/focus and the first, middle and last date underneath */
export function DailyBars({ points, label, unit = '' }: { points: DayPoint[]; label: string; unit?: string }) {
  const W = 600;
  const H = 120;
  const max = Math.max(...points.map((p) => p.v), 1);
  const gap = 3;
  const bw = (W - gap * (points.length - 1)) / Math.max(points.length, 1);
  const total = points.reduce((s, p) => s + p.v, 0);
  const peak = points.reduce((a, p) => (p.v > a.v ? p : a), points[0] ?? { day: '', v: 0 });
  return (
    <figure className="adm-chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="adm-bars" role="img" aria-label={`${label}: ${num(total)} in total over ${points.length} days${points.length ? `, busiest ${dayLabel(peak.day)} with ${num(peak.v)}` : ''}`}>
        {[0.5, 1].map((f) => (
          <line key={f} x1="0" x2={W} y1={H - H * f * 0.96} y2={H - H * f * 0.96} className="adm-grid-line" vectorEffect="non-scaling-stroke" />
        ))}
        {points.map((p, i) => {
          const h = Math.max(p.v > 0 ? 2 : 0, (p.v / max) * (H - 4));
          return (
            <rect key={p.day} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx="2" className="adm-bar">
              <title>{`${dayLabel(p.day)}: ${num(p.v)}${unit}`}</title>
            </rect>
          );
        })}
      </svg>
      {points.length > 1 && (
        <figcaption className="adm-axis">
          <span>{dayLabel(points[0]!.day)}</span>
          <span>{dayLabel(points[Math.floor(points.length / 2)]!.day)}</span>
          <span>{dayLabel(points[points.length - 1]!.day)}</span>
        </figcaption>
      )}
    </figure>
  );
}

/** Two or more lines on the same days, with a legend */
export function MultiLine({ series, days, label }: { series: { name: string; values: number[]; cls: string }[]; days: string[]; label: string }) {
  const W = 600;
  const H = 120;
  const max = Math.max(...series.flatMap((s) => s.values), 1);
  return (
    <figure className="adm-chart">
      <ul className="adm-legend" aria-hidden>
        {series.map((s) => (
          <li key={s.name}>
            <span className={`adm-swatch ${s.cls}`} />
            {s.name}
          </li>
        ))}
      </ul>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="adm-bars"
        role="img"
        aria-label={`${label}: ${series.map((s) => `${s.name} now ${num(s.values[s.values.length - 1] ?? 0)}, peak ${num(Math.max(...s.values, 0))}`).join('; ')}`}
      >
        {[0.5, 1].map((f) => (
          <line key={f} x1="0" x2={W} y1={H - H * f * 0.96} y2={H - H * f * 0.96} className="adm-grid-line" vectorEffect="non-scaling-stroke" />
        ))}
        {series.map((s) => (
          <path key={s.name} d={sparkPath(s.values, W, H - 4, max)} className={`adm-line ${s.cls}`} vectorEffect="non-scaling-stroke" transform="translate(0 2)" />
        ))}
      </svg>
      {days.length > 1 && (
        <figcaption className="adm-axis">
          <span>{dayLabel(days[0]!)}</span>
          <span>{dayLabel(days[Math.floor(days.length / 2)]!)}</span>
          <span>{dayLabel(days[days.length - 1]!)}</span>
        </figcaption>
      )}
    </figure>
  );
}

export interface Part {
  label: string;
  value: number;
  /** CSS class that sets the fill, e.g. adm-c1 */
  cls: string;
}

/** Ring split with a legend that carries the numbers (so colour is never the only cue) */
export function Donut({ parts, label, centre }: { parts: Part[]; label: string; centre: string }) {
  const id = useId();
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="adm-donut">
      <svg viewBox="0 0 120 120" role="img" aria-labelledby={id} className="adm-donut-svg">
        <title id={id}>{`${label}: ${parts.map((p) => `${p.label} ${num(p.value)}`).join(', ')}`}</title>
        <circle cx="60" cy="60" r={R} className="adm-ring-bg" />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * C;
            const el = (
              <circle key={p.label} cx="60" cy="60" r={R} className={`adm-ring ${p.cls}`} strokeDasharray={`${Math.max(len - 1.5, 0)} ${C}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />
            );
            offset += len;
            return el;
          })}
        <text x="60" y="58" textAnchor="middle" className="adm-donut-num">{centre}</text>
        <text x="60" y="74" textAnchor="middle" className="adm-donut-sub">{label}</text>
      </svg>
      <ul className="adm-legend adm-legend-col">
        {parts.map((p) => (
          <li key={p.label}>
            <span className={`adm-swatch ${p.cls}`} />
            <span className="grow">{p.label}</span>
            <span className="adm-legend-n">{num(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bars with the value at the end of each row */
export function HBars({ rows, format = num, max }: { rows: { label: string; value: number; note?: string }[]; format?: (n: number) => string; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="adm-hbars">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="adm-hbar-label" title={r.label}>{r.label}</span>
          <span className="adm-hbar-track" aria-hidden>
            <span className="adm-hbar-fill" style={{ width: `${Math.max(r.value > 0 ? 1.5 : 0, (r.value / top) * 100)}%` }} />
          </span>
          <span className="adm-hbar-val">{format(r.value)}{r.note && <span className="adm-stat-sub"> {r.note}</span>}</span>
        </li>
      ))}
    </ul>
  );
}
