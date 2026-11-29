import { useId, useState, type PointerEvent } from 'react';

// Small SVG charts for the admin area. Colours come from CSS variables so every theme and the
// colour-blind palette restyle them, and every chart has a text summary for screen readers.

const nf = new Intl.NumberFormat('en-GB');
export const num = (n: number) => nf.format(Math.round(n));

export interface DayPoint {
  day: string; // YYYY-MM-DD
  v: number;
}
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Pointer position over a chart -> which of `n` equal columns it is in */
function useColumnHover(n: number) {
  const [i, setI] = useState<number | null>(null);
  const handlers = {
    onPointerMove: (e: PointerEvent<Element>) => {
      const r = e.currentTarget.getBoundingClientRect();
      setI(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n))));
    },
    onPointerLeave: () => setI(null),
    onBlur: () => setI(null),
  };
  return [i, handlers] as const;
}

function Tip({ at, n, title, rows }: { at: number; n: number; title: string; rows: { label: string; value: string; cls?: string }[] }) {
  const f = (at + 0.5) / n;
  return (
    <div className="adm-tip" style={{ left: `${Math.min(Math.max(f * 100, 14), 86)}%` }} role="status">
      <strong>{title}</strong>
      {rows.map((r) => (
        <span key={r.label}>
          {r.cls && <i className={`adm-swatch ${r.cls}`} />}
          {r.label} <b>{r.value}</b>
        </span>
      ))}
    </div>
  );
}

/** One step per day. Hover or focus a day for its value; the busiest day is marked. */
export function DailyBars({ points, label, unit = '', labelFor = dayLabel }: { points: DayPoint[]; label: string; unit?: string; labelFor?: (d: string) => string }) {
  const W = 600;
  const H = 120;
  const max = Math.max(...points.map((p) => p.v), 1);
  const total = points.reduce((s, p) => s + p.v, 0);
  const peak = points.reduce((a, p) => (p.v > a.v ? p : a), points[0] ?? { day: '', v: 0 });
  const [hi, hv] = useColumnHover(points.length);
  const hp = hi !== null ? points[hi] : null;
  return (
    <figure className="adm-chart">
      <div className="adm-plot" {...hv}>
        <span className="adm-ymax" aria-hidden="true">{num(max)}</span>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="adm-bars" role="img" aria-label={`${label}: ${num(total)} in total over ${points.length} days${points.length ? `, busiest ${labelFor(peak.day)} with ${num(peak.v)}` : ''}`}>
          {[0.5, 1].map((f) => (
            <line key={f} x1="0" x2={W} y1={H - H * f * 0.96} y2={H - H * f * 0.96} className="adm-grid-line" vectorEffect="non-scaling-stroke" />
          ))}
          {/* A step line, not bars: each day holds flat across its slot (straight lines only) */}
          <path
            d={points.map((p, i) => `${i ? 'V' : 'M0 '}${(H - (p.v / max) * (H - 4)).toFixed(1)}H${(((i + 1) * W) / points.length).toFixed(1)}`).join('')}
            className="adm-step"
            vectorEffect="non-scaling-stroke"
          />
          {hi !== null && <rect x={(hi * W) / points.length} y="0" width={W / points.length} height={H} className="adm-step-hot" />}
        </svg>
        {hp && hi !== null && <Tip at={hi} n={points.length} title={labelFor(hp.day)} rows={[{ label: label.replace(/ per day$/, ''), value: `${num(hp.v)}${unit}` }]} />}
      </div>
      {points.length > 1 && (
        <figcaption className="adm-axis">
          <span>{labelFor(points[0]!.day)}</span>
          <span>{labelFor(points[Math.floor(points.length / 2)]!.day)}</span>
          <span>{labelFor(points[points.length - 1]!.day)}</span>
        </figcaption>
      )}
    </figure>
  );
}

/**
 * Lines on shared x positions. Lines only ever run straight across or straight up and down (each
 * reading holds until the next), and hovering shows every series at that position.
 */
export function MultiLine({ series, days, label, format = num, axis, titles }: { series: { name: string; values: number[]; cls: string }[]; days: string[]; label: string; format?: (n: number) => string; axis?: string[]; titles?: string[] }) {
  const W = 600;
  const H = 120;
  const n = days.length;
  const max = Math.max(...series.flatMap((s) => s.values), 1) * 1.08;
  const y = (v: number) => 2 + (H - 4) - (v / max) * (H - 4);
  const [hi, hv] = useColumnHover(n);
  const path = (values: number[]) => {
    let d = `M0,${y(values[0] ?? 0).toFixed(1)}`;
    values.forEach((v, i) => {
      if (i > 0) d += ` V${y(v).toFixed(1)}`;
      d += ` H${(((i + 1) / n) * W).toFixed(1)}`;
    });
    return d;
  };
  const ticks = axis ?? [days[0], days[Math.floor(n / 2)], days[n - 1]].map((d) => (d ? dayLabel(d) : ''));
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
      <div className="adm-plot" {...hv}>
        <span className="adm-ymax" aria-hidden="true">{format(max / 1.08)}</span>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="adm-bars"
          role="img"
          aria-label={`${label}: ${series.map((s) => `${s.name} now ${format(s.values[s.values.length - 1] ?? 0)}, peak ${format(Math.max(...s.values, 0))}`).join('; ')}`}
        >
          {[0.5, 1].map((f) => (
            <line key={f} x1="0" x2={W} y1={H - H * f * 0.96} y2={H - H * f * 0.96} className="adm-grid-line" vectorEffect="non-scaling-stroke" />
          ))}
          {series.map((s) => (
            <path key={s.name} d={path(s.values)} className={`adm-line ${s.cls}`} vectorEffect="non-scaling-stroke" />
          ))}
          {hi !== null && <line x1={((hi + 0.5) / n) * W} x2={((hi + 0.5) / n) * W} y1="0" y2={H} className="adm-cursor" vectorEffect="non-scaling-stroke" />}
        </svg>
        {hi !== null && <Tip at={hi} n={n} title={titles?.[hi] ?? dayLabel(days[hi]!)} rows={series.map((s) => ({ label: s.name, value: format(s.values[hi] ?? 0), cls: s.cls }))} />}
      </div>
      {n > 1 && (
        <figcaption className="adm-axis">
          {ticks.map((t, i) => (
            <span key={i}>{t}</span>
          ))}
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

/** Ring split with a legend that carries the numbers. Hover a slice or a row to see its share. */
export function Donut({ parts, label, centre }: { parts: Part[]; label: string; centre: string }) {
  const id = useId();
  const [hot, setHot] = useState<string | null>(null);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const h = parts.find((p) => p.label === hot);
  return (
    <div className="adm-donut">
      <svg viewBox="0 0 120 120" role="img" aria-labelledby={id} className="adm-donut-svg">
        <title id={id}>{`${label}: ${parts.map((p) => `${p.label} ${num(p.value)}`).join(', ')}`}</title>
        <circle cx="60" cy="60" r={R} className="adm-ring-bg" />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * C;
            const el = (
              <circle
                key={p.label}
                cx="60"
                cy="60"
                r={R}
                className={`adm-ring ${p.cls}${hot === p.label ? ' hot' : hot ? ' dim' : ''}`}
                strokeDasharray={`${Math.max(len - 1.5, 0)} ${C}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
                onPointerEnter={() => setHot(p.label)}
                onPointerLeave={() => setHot(null)}
              />
            );
            offset += len;
            return el;
          })}
        <text x="60" y="58" textAnchor="middle" className="adm-donut-num">{h ? num(h.value) : centre}</text>
        <text x="60" y="74" textAnchor="middle" className="adm-donut-sub">{h ? `${total ? Math.round((h.value / total) * 100) : 0}% ${h.label}` : label}</text>
      </svg>
      <ul className="adm-legend adm-legend-col">
        {parts.map((p) => (
          <li key={p.label} className={hot === p.label ? 'hot' : ''} onPointerEnter={() => setHot(p.label)} onPointerLeave={() => setHot(null)}>
            <span className={`adm-swatch ${p.cls}`} />
            <span className="grow">{p.label}</span>
            <span className="adm-legend-n">{num(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface FunnelStep {
  key: string;
  label: string;
  count: number;
  note?: string;
  ofPrevious: number | null;
}

/** Each step as a bar against the first, with how many carried on from the step before and how many stopped */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const top = Math.max(steps[0]?.count ?? 0, ...steps.map((s) => s.count), 1);
  return (
    <ol className="adm-funnel">
      {steps.map((s, i) => {
        const prev = steps[i - 1];
        const lost = prev ? Math.max(0, prev.count - s.count) : 0;
        return (
          <li key={s.key} tabIndex={0} title={s.note}>
            <div className="adm-funnel-head">
              <span className="adm-funnel-name"><b>{i + 1}</b> {s.label}</span>
              <span className="adm-funnel-n">{num(s.count)}</span>
            </div>
            <span className="adm-hbar-track" aria-hidden>
              <span className="adm-hbar-fill" style={{ width: `${Math.max(s.count > 0 ? 1.5 : 0, (s.count / top) * 100)}%` }} />
            </span>
            <div className="adm-funnel-foot">
              <span className="muted">{s.note}</span>
              {prev && (
                <span className={lost > 0 ? 'adm-funnel-loss' : 'muted'}>
                  {s.ofPrevious !== null ? `${s.ofPrevious}% carried on` : ''}{lost > 0 ? ` · ${num(lost)} stopped here` : ''}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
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
