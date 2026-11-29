'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

export function ThemeProvider({
  children,
  initialTheme = 'light',
}: {
  children: React.ReactNode;
  initialTheme?: ThemeMode;
}) {
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('tadrik_theme') as ThemeMode | null;
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const resolved: ThemeMode = saved === 'dark' || saved === 'light'
        ? saved
        : prefersDark
        ? 'dark'
        : initialTheme;
      setThemeState(resolved);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
    } catch {
      // ignore storage access issues
    }
  }, [initialTheme]);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    document.documentElement.classList.toggle('dark', mode === 'dark');
    try {
      window.localStorage.setItem('tadrik_theme', mode);
    } catch {
      // ignore
    }
    fetch('/api/v1/user/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ themeMode: mode }),
    }).catch(() => {});
  };

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
