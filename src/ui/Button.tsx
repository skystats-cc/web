import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from '../lib/router';

export type ButtonVariant = 'primary' | 'secondary' | 'gradient' | 'danger' | 'danger-outline' | 'discord' | 'gold' | 'gold-soft';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}
type AsLink = Common & { href: string; external?: boolean; download?: boolean; onClick?: never; type?: never; disabled?: never };
type AsButton = Common & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>;

const cls = (variant: ButtonVariant, size: ButtonSize, extra?: string) => ['ui-btn', `ui-btn-${variant}`, `ui-btn-${size}`, extra].filter(Boolean).join(' ');

/**
 * The one button. With `href` it renders a link: in-app paths use the router, `external` opens a
 * new tab, `download` downloads. Colours come from the theme (--accent, --accent-gradient).
 */
export function Button(props: AsLink | AsButton) {
  const { variant = 'primary', size = 'md', className, children } = props;
  const c = cls(variant, size, className);
  if (props.href !== undefined) {
    const { href, external, download } = props;
    if (external) return <a className={c} href={href} target="_blank" rel="noreferrer">{children}</a>;
    if (download || !href.startsWith('/') || href.startsWith('/v1/')) return <a className={c} href={href} download={download || undefined}>{children}</a>;
    return <Link className={c} href={href}>{children}</Link>;
  }
  const { variant: _v, size: _s, className: _c, children: _ch, href: _h, ...rest } = props;
  return <button type="button" className={c} {...rest}>{children}</button>;
}
