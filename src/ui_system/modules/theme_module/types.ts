import type { Theme, ThemeOptions } from '@mui/material/styles';

export type ThemeMode = 'light' | 'dark';

export interface ThemeConfig extends ThemeOptions {}

export interface ThemeContextValue {
  theme: Theme;
  mode: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}
