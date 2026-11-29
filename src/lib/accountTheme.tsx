import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { sanitizeTheme, themeVars, type UiTheme } from '../ui';
import { api } from './api';
import { useSession } from './session';

export type PlanTier = 'free' | 'pro' | 'max';

interface AccountTheme {
  /** The signed-in account's plan (free while loading or signed out) */
  tier: PlanTier;
  /** Pro and Max can pick a theme. It always applies: there's no "show my perks" switch any more. */
  canTheme: boolean;
  theme: UiTheme | null;
  setTheme: (t: UiTheme | null) => void;
}
const Ctx = createContext<AccountTheme>({ tier: 'free', canTheme: false, theme: null, setTheme: () => {} });

// Stored on this device for now. When the server stores themes, load and save them here instead;
// nothing else changes, because every component already reads the theme's CSS variables.
const KEY = 'ss:account-theme';
function readStored(): UiTheme | null {
  try {
    return sanitizeTheme(JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<UiTheme> | null);
  } catch {
    return null;
  }
}

/** Applies a paid account's theme to the whole site (CSS variables on <html>) */
export function AccountThemeProvider({ children }: { children: ReactNode }) {
  const { account } = useSession();
  const [tier, setTier] = useState<PlanTier>('free');
  const [theme, setThemeState] = useState<UiTheme | null>(readStored);
  const canTheme = tier !== 'free';

  useEffect(() => {
    if (!account) return setTier('free');
    api.billing
      .entitlement()
      .then((e) => setTier(e.tier))
      .catch(() => setTier('free'));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = canTheme ? theme : null;
  useEffect(() => {
    const root = document.documentElement;
    const vars = themeVars(active) as Record<string, string>;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) root.style.removeProperty(k);
    };
  }, [active]);

  const setTheme = (t: UiTheme | null) => {
    const clean = sanitizeTheme(t);
    setThemeState(clean);
    try {
      if (clean) window.localStorage.setItem(KEY, JSON.stringify(clean));
      else window.localStorage.removeItem(KEY);
    } catch {
      /* this visit only */
    }
  };


  return <Ctx.Provider value={{ tier, canTheme, theme, setTheme }}>{children}</Ctx.Provider>;
}

export const useAccountTheme = () => useContext(Ctx);
