import { useLayoutEffect, useRef } from 'react';
import type { BeforeMount, Monaco } from '@monaco-editor/react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { getSystemTheme, POWERSYNC_MONACO_THEME, type ThemeValue } from '@/lib/themes';

const getTheme = (theme: ThemeValue) => {
  const currentTheme = theme === 'system' ? getSystemTheme() : theme;
  const isDarkMode = currentTheme.includes('dark');
  return {
    base: isDarkMode ? ('vs-dark' as const) : ('vs' as const), // can also be vs-dark or hc-black
    inherit: true, // can also be false to completely replace the builtin rules
    rules: [
      { token: '', background: isDarkMode ? '1f1f1f' : 'f8f9fa' },
      {
        token: '',
        background: isDarkMode ? '1f1f1f' : 'f8f9fa',
        foreground: isDarkMode ? 'd4d4d4' : '444444'
      },
      { token: 'string.sql', foreground: '24b47e' },
      { token: 'comment', foreground: '666666' },
      { token: 'predefined.sql', foreground: isDarkMode ? 'D4D4D4' : '444444' }
    ],
    colors: { 'editor.background': isDarkMode ? '#0F172BFF' : '#f8f9fa' }
  };
};

/**
 * Applies the PowerSync theme to a Monaco editor. Defining it in `beforeMount`
 * means the theme exists before the editor is created, so there is no flash of
 * the default theme; it is redefined whenever the app theme changes. Applying it
 * per editor, rather than from the app root, keeps Monaco from loading on pages
 * without an editor.
 */
export const useMonacoTheme = () => {
  const { theme } = useTheme();
  const monacoRef = useRef<Monaco | null>(null);
  // @monaco-editor/react keeps the first beforeMount it receives, so the handler
  // reads the theme from a ref rather than from this render.
  const themeRef = useRef(theme);

  useLayoutEffect(() => {
    themeRef.current = theme;
    if (monacoRef.current && theme) {
      monacoRef.current.editor.defineTheme(POWERSYNC_MONACO_THEME, getTheme(theme));
    }
  }, [theme]);

  const handleBeforeMount: BeforeMount = (monaco) => {
    monacoRef.current = monaco;
    if (themeRef.current) {
      monaco.editor.defineTheme(POWERSYNC_MONACO_THEME, getTheme(themeRef.current));
    }
  };

  return { handleBeforeMount };
};
