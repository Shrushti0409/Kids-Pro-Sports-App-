import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { themes } from './themes';
import { getStoredItem, setStoredItem } from '../utils/storage';

const ThemeContext = createContext(null);
const THEME_KEY = 'kpsa-theme-preference';

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState('light');

  useEffect(() => {
    let active = true;
    getStoredItem(THEME_KEY)
      .then((savedMode) => {
        if (active && (savedMode === 'dark' || savedMode === 'light')) setMode(savedMode);
      })
      .catch((error) => console.error('Unable to load the saved theme preference.', error));
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({
    mode,
    isDark: mode === 'dark',
    colors: themes[mode],
    toggleMode: async () => {
      const nextMode = mode === 'dark' ? 'light' : 'dark';
      setMode(nextMode);
      try {
        await setStoredItem(THEME_KEY, nextMode);
      } catch (error) {
        console.error('Unable to save the selected theme preference.', error);
      }
    },
    setMode: async (nextMode) => {
      if (nextMode !== 'dark' && nextMode !== 'light') return;
      setMode(nextMode);
      try {
        await setStoredItem(THEME_KEY, nextMode);
      } catch (error) {
        console.error('Unable to save the selected theme preference.', error);
      }
    },
  }), [mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
