import type { ReactNode } from 'react';

interface SegmentedProps<K extends string> {
  label: string;
  value: K;
  options: { key: K; label: ReactNode }[];
  onChange: (key: K) => void;
  className?: string;
}

/** Pick one of a few options, shown side by side (radio group underneath, so arrow keys work) */
export function Segmented<K extends string>({ label, value, options, onChange, className }: SegmentedProps<K>) {
  return (
    <div className={['ui-seg', className].filter(Boolean).join(' ')} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          tabIndex={value === o.key ? 0 : -1}
          className={value === o.key ? 'on' : ''}
          onClick={() => onChange(o.key)}
          onKeyDown={(e) => {
            const i = options.findIndex((x) => x.key === value);
            const next = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : null;
            if (next === null) return;
            e.preventDefault();
            const target = options[(next + options.length) % options.length]!;
            onChange(target.key);
            (e.currentTarget.parentElement?.querySelectorAll('button')[(next + options.length) % options.length] as HTMLElement | undefined)?.focus();
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** On/off switch with a label and optional hint */
export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    // A div, not a button: a button's height doesn't follow wrapped text inside it
    <div
      role="switch"
      tabIndex={0}
      aria-checked={checked}
      aria-label={label}
      className="ui-switch"
      onClick={() => onChange(!checked)}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onChange(!checked);
        }
      }}
    >
      <span className="ui-switch-text">
        <strong>{label}</strong>
        {hint && <span>{hint}</span>}
      </span>
      <span className="ui-switch-track" aria-hidden>
        <span className="ui-switch-knob" />
      </span>
    </div>
  );
}

/** Small pill tabs (Monthly / Yearly, Day / Week / Month). A radio group, like Segmented, but compact. */
export function Pills<K extends string>({ label, value, options, onChange }: { label: string; value: K; options: { key: K; label: ReactNode }[]; onChange: (key: K) => void }) {
  return (
    <div className="ui-pills" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
