import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import {
  type AppearancePreference,
  buildTheme,
  resolveStyle,
  type Theme,
  type ThemeStylePreference,
} from './tokens';

const STORAGE_KEY = 'settings.theme.v1';

type ThemeContextValue = {
  theme: Theme;
  stylePref: ThemeStylePreference;
  appearance: AppearancePreference;
  setStylePref: (s: ThemeStylePreference) => void;
  setAppearance: (a: AppearancePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [stylePref, setStylePref] = useState<ThemeStylePreference>('auto');
  const [appearance, setAppearance] = useState<AppearancePreference>('system');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as Partial<{ stylePref: ThemeStylePreference; appearance: AppearancePreference }>;
        if (saved.stylePref) setStylePref(saved.stylePref);
        if (saved.appearance) setAppearance(saved.appearance);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ stylePref, appearance })).catch(() => {});
  }, [loaded, stylePref, appearance]);

  const value = useMemo<ThemeContextValue>(() => {
    const dark = appearance === 'system' ? system === 'dark' : appearance === 'dark';
    return { theme: buildTheme(resolveStyle(stylePref), dark), stylePref, appearance, setStylePref, setAppearance };
  }, [stylePref, appearance, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeSettings(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemeSettings must be used inside ThemeProvider');
  return ctx;
}

export function useTheme(): Theme {
  return useThemeSettings().theme;
}
