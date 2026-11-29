import type { ReactNode } from 'react';

interface Props {
  title?: ReactNode;
  /** Right side of the header: a button, a date… */
  action?: ReactNode;
  /** 'themed' draws a gradient border from the theme; 'danger' for destructive sections */
  variant?: 'default' | 'themed' | 'danger';
  center?: boolean;
  className?: string;
  /** Accessible name when there is no visible title */
  label?: string;
  children?: ReactNode;
}

export function Card({ title, action, variant = 'default', center, className, label, children }: Props) {
  const c = ['ui-card', variant !== 'default' && `ui-card-${variant}`, center && 'ui-card-center', className].filter(Boolean).join(' ');
  return (
    <section className={c} aria-label={label}>
      {(title || action) && (
        <div className="ui-card-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
