export const POWERSYNC_UI_THEME = 'powersync-ui-theme';
export const POWERSYNC_MONACO_THEME = 'powersync';

export type SystemTheme = 'light' | 'dark';
export type ThemeValue = SystemTheme | 'system';

export interface Theme {
  name: string;
  value: ThemeValue;
}

export const themes: Theme[] = [
  { name: 'System', value: 'system' },
  { name: 'Dark', value: 'dark' },
  { name: 'Light', value: 'light' }
];

export function getSystemTheme(): SystemTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
