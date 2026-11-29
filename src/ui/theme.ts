import type { CSSProperties } from 'react';

/**
 * A colour theme for part of the UI, like a Discord profile theme. Every UI component reads its
 * colours from CSS variables, so applying a theme to a wrapper (ThemeScope) restyles everything
 * inside it: buttons, badges, themed cards, gradients.
 *
 * Free accounts use the site theme. Paid accounts will be able to pick their own (stored on the
 * server later); a theme can also scope to one card, e.g. another player's profile card.
 */
export interface UiTheme {
  /** Main accent: primary buttons, links, highlights. Hex, e.g. #00c805 */
  accent: string;
  /** Second colour; when set, gradients run accent → accent2 */
  accent2?: string;
  /** Gradient direction in degrees (default 135) */
  angle?: number;
}

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v);

/** Relative luminance (WCAG) of a #rrggbb colour */
export function luminance(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

/** Black or white text, whichever reads better on the colour */
export const onColour = (hex: string) => (luminance(hex) > 0.25 ? '#000' : '#fff');

/** Drops anything invalid so a bad stored theme can never break the page */
export function sanitizeTheme(t: Partial<UiTheme> | null | undefined): UiTheme | null {
  if (!t || !isHex(t.accent)) return null;
  const angle = Number.isFinite(t.angle) ? Math.round(((t.angle! % 360) + 360) % 360) : undefined;
  return { accent: t.accent, ...(isHex(t.accent2) ? { accent2: t.accent2 } : {}), ...(angle !== undefined ? { angle } : {}) };
}

/** CSS variables for a theme. Components only ever read these. */
export function themeVars(theme: UiTheme | null): CSSProperties {
  const t = sanitizeTheme(theme);
  if (!t) return {};
  const second = t.accent2 ?? t.accent;
  return {
    '--accent': t.accent,
    '--accent-2': second,
    '--on-accent': onColour(t.accent),
    '--accent-gradient': `linear-gradient(${t.angle ?? 135}deg, ${t.accent}, ${second})`,
  } as CSSProperties;
}

/** Starting points for the theme picker (paid) */
export const THEME_PRESETS: { name: string; theme: UiTheme }[] = [
  { name: 'Emerald', theme: { accent: '#00c805' } },
  { name: 'Ocean', theme: { accent: '#2bb3ff', accent2: '#5b5bff' } },
  { name: 'Sunset', theme: { accent: '#ff7a59', accent2: '#ff3d77' } },
  { name: 'Violet', theme: { accent: '#8b5cf6', accent2: '#d946ef' } },
  { name: 'Rose', theme: { accent: '#fb7185', accent2: '#f43f5e' } },
  { name: 'Gold', theme: { accent: '#ffc53d', accent2: '#ff8a00' } },
  { name: 'Mono', theme: { accent: '#e5e7eb', accent2: '#9ca3af' } },
  { name: 'Aurora', theme: { accent: '#3ddc97', accent2: '#7c83ff', angle: 120 } },
];
