import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { getThemePreference, setThemePreference as saveThemePreference } from '@/services/storage';
import { ThemePreference } from '@/types';
import { ColorPalette, darkPalette, lightPalette } from './palettes';
import { iconSizes, motion, radii, shadows, spacing, typography } from './tokens';

export interface AppTheme {
  colors: ColorPalette;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  shadows: typeof shadows;
  iconSizes: typeof iconSizes;
  motion: typeof motion;
  isDark: boolean;
  reducedMotion: boolean;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<AppTheme | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let mounted = true;
    void getThemePreference().then((saved) => {
      if (mounted && saved) {
        setPreferenceState(saved);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setPreference = useCallback(async (pref: ThemePreference) => {
    setPreferenceState(pref);
    await saveThemePreference(pref);
  }, []);

  const isDark =
    preference === 'dark' || (preference === 'system' && systemScheme === 'dark');

  const value = useMemo<AppTheme>(
    () => ({
      colors: isDark ? darkPalette : lightPalette,
      spacing,
      radii,
      typography,
      shadows,
      iconSizes,
      motion,
      isDark,
      reducedMotion,
      preference,
      setPreference,
    }),
    [isDark, reducedMotion, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
