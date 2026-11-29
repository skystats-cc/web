import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { sanitizeTheme, themeVars, type UiTheme } from '../ui';
import { api } from './api';
import { useSession } from './session';

interface AccountTheme {
  /** Pro and Max can pick a theme */
  canTheme: boolean;
  theme: UiTheme | null;
  setTheme: (t: UiTheme | null) => void;
  /** Show or hide the perks of the plan (theme colours) without losing them. On by default. */
  perks: boolean;
  setPerks: (on: boolean) => void;
}
const Ctx = createContext<AccountTheme>({ canTheme: false, theme: null, setTheme: () => {}, perks: true, setPerks: () => {} });
const PERKS_KEY = 'ss:perks';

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
  const [canTheme, setCanTheme] = useState(false);
  const [theme, setThemeState] = useState<UiTheme | null>(readStored);
  const [perks, setPerksState] = useState(() => {
    try {
      return window.localStorage.getItem(PERKS_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!account) return setCanTheme(false);
    api.billing
      .entitlement()
      .then((e) => setCanTheme(e.tier === 'pro' || e.tier === 'max'))
      .catch(() => setCanTheme(false));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = canTheme && perks ? theme : null;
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

  const setPerks = (on: boolean) => {
    setPerksState(on);
    try {
      if (on) window.localStorage.removeItem(PERKS_KEY);
      else window.localStorage.setItem(PERKS_KEY, 'off');
    } catch {
      /* this visit only */
    }
  };

  return <Ctx.Provider value={{ canTheme, theme, setTheme, perks, setPerks }}>{children}</Ctx.Provider>;
}

export const useAccountTheme = () => useContext(Ctx);
