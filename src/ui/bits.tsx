import type { ReactNode } from 'react';

export type Tone = 'good' | 'warn' | 'bad' | 'brand' | 'accent' | 'neutral' | 'unknown';

/** Small rounded label: "Coming soon", "Pro", "Operational" */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`ui-badge ui-tone-${tone}`}>{children}</span>;
}

export function StatusDot({ tone }: { tone: Tone }) {
  return <span className={`ui-dot ui-tone-${tone}`} aria-hidden />;
}

/** Page title and intro line */
export function PageHeader({ title, lede, children }: { title: ReactNode; lede?: ReactNode; children?: ReactNode }) {
  return (
    <header className="ui-page-header">
      <h1>{title}</h1>
      {lede && <p className="ui-lede">{lede}</p>}
      {children}
    </header>
  );
}

/** A titled block of a page */
export function Section({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section className="ui-section" aria-labelledby={id}>
      <h2 id={id} className="ui-section-title">{title}</h2>
      {children}
    </section>
  );
}

/** Horizontal group that wraps (buttons, chips) */
export function Row({ children, center }: { children: ReactNode; center?: boolean }) {
  return <div className={`ui-row${center ? ' ui-row-center' : ''}`}>{children}</div>;
}

/** Message box above or inside a card */
export function Notice({ tone = 'neutral', children }: { tone?: 'neutral' | 'warn' | 'bad' | 'good'; children: ReactNode }) {
  return <p className={`ui-notice ui-tone-${tone}`} role={tone === 'bad' ? 'alert' : undefined}>{children}</p>;
}

/** Bordered list; each item is a row with optional trailing content */
export function List({ children }: { children: ReactNode }) {
  return <ul className="ui-list">{children}</ul>;
}
export function ListItem({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <li>
      <span className="ui-list-main">{children}</span>
      {trailing && <span className="ui-list-trailing">{trailing}</span>}
    </li>
  );
}

/** GitHub-style danger zone: a red-bordered box of rows, each with an explanation and a button */
export function DangerZone({ title = 'Danger zone', children }: { title?: string; children: ReactNode }) {
  return (
    <section className="ui-danger-zone" aria-labelledby="danger-zone-h">
      <h2 id="danger-zone-h">{title}</h2>
      <div className="ui-danger-box">{children}</div>
    </section>
  );
}
export function DangerRow({ title, description, action }: { title: string; description: ReactNode; action: ReactNode }) {
  return (
    <div className="ui-danger-row">
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
