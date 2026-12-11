import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { themes } from './themes';

const ThemeContext = createContext(null);
const THEME_KEY = 'kpsa-theme-preference';

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState('dark');

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(THEME_KEY)
      .then((savedMode) => {
        if (active && (savedMode === 'dark' || savedMode === 'light')) setMode(savedMode);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({
    mode,
    isDark: mode === 'dark',
    colors: themes[mode],
    toggleMode: async () => {
      const nextMode = mode === 'dark' ? 'light' : 'dark';
      setMode(nextMode);
      try { await SecureStore.setItemAsync(THEME_KEY, nextMode); } catch (_) {}
    },
    setMode: async (nextMode) => {
      if (nextMode !== 'dark' && nextMode !== 'light') return;
      setMode(nextMode);
      try { await SecureStore.setItemAsync(THEME_KEY, nextMode); } catch (_) {}
    },
  }), [mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
