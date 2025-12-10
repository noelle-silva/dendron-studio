import type { Theme, ThemeOptions } from '@mui/material/styles';

export type ThemeMode = 'light' | 'dark';

export interface ThemeConfig extends ThemeOptions {}

export type ColorToneKey =
  | '50'
  | '100'
  | '200'
  | '300'
  | '400'
  | '500'
  | '600'
  | '700'
  | '800'
  | '900';

export type ColorRamp = Partial<Record<ColorToneKey, string>>;

export interface PresetPalette {
  primary: ColorRamp;
  secondary: ColorRamp;
  background?: {
    default: string;
    paper: string;
  };
  divider?: string;
}

export interface ColorPreset {
  id: string;
  name: string;
  mode: ThemeMode;
  palette: PresetPalette;
}

export interface ThemeContextValue {
  theme: Theme;
  mode: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  presets: ColorPreset[];
  activePreset: ColorPreset;
  setActivePreset: (presetId: string) => void;
  upsertPreset: (preset: ColorPreset) => void;
  deletePreset: (presetId: string) => void;
}
