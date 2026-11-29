import type { ReactNode } from 'react';
import { themeVars, type UiTheme } from './theme';

/**
 * Applies a theme to everything inside it. `display: contents` keeps layout untouched; CSS
 * variables still inherit through it.
 */
export function ThemeScope({ theme, children }: { theme: UiTheme | null; children: ReactNode }) {
  if (!theme) return <>{children}</>;
  return <div style={{ display: 'contents', ...themeVars(theme) }}>{children}</div>;
}
