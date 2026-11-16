import { createContext, useContext, useEffect, useState } from 'react';
import { getSystemTheme, POWERSYNC_UI_THEME, type ThemeValue } from '@/lib/themes';

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: ThemeValue;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: ThemeValue;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemeValue) => void;
};

const initialState: ThemeProviderState = {
  theme: 'system',
  resolvedTheme: 'light',
  setTheme: () => null
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = POWERSYNC_UI_THEME,
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<ThemeValue>(
    () => (localStorage.getItem(storageKey) as ThemeValue) || defaultTheme
  );

  useEffect(() => {
    const root = window.document.documentElement;

    root.classList.remove('light', 'dark');

    if (theme === 'system') {
      const systemTheme = getSystemTheme();
      root.classList.add(systemTheme);
      return;
    }

    root.classList.add(theme);
  }, [theme]);

  const resolvedTheme = theme === 'system' ? getSystemTheme() : theme;

  const value = {
    theme,
    resolvedTheme,
    setTheme: (theme: ThemeValue) => {
      localStorage.setItem(storageKey, theme);
      setTheme(theme);
    }
  };

  return (
    <ThemeProviderContext {...props} value={value}>
      {children}
    </ThemeProviderContext>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined) throw new Error('useTheme must be used within a theme');

  return context;
};
