import { createTheme, Theme, lighten, darken } from '@mui/material/styles';
import type { ThemeMode, ThemeConfig, ColorPreset, ColorRamp, ColorToneKey } from './types';

let customConfig: ThemeConfig = {};

export function configureTheme(config: ThemeConfig): void {
  customConfig = config;
}

export const DEFAULT_COLOR_PRESET: ColorPreset = {
  id: 'default-palette',
  name: '默认配色',
  mode: 'light',
  palette: {
    primary: {
      '300': '#34495e',
      '500': '#2c3e50',
      '700': '#1c2833',
    },
    secondary: {
      '300': '#9b59b6',
      '500': '#8e44ad',
      '700': '#6c3483',
    },
    background: {
      default: '#f8f9fa',
      paper: '#ffffff',
    },
    divider: '#eceff1',
  },
};

function pickTone(ramp: ColorRamp, preferred: ColorToneKey[], fallback: string): string {
  for (const key of preferred) {
    if (key in ramp && ramp[key]) return ramp[key] as string;
  }
  return fallback;
}

export function createAppTheme(mode: ThemeMode, preset: ColorPreset = DEFAULT_COLOR_PRESET): Theme {
  const bgBody = preset.palette.background?.default ?? (mode === 'light' ? '#f8f9fa' : '#1a1a1a');
  const bgSurface = preset.palette.background?.paper ?? (mode === 'light' ? '#ffffff' : '#2d2d2d');
  const borderColor = preset.palette.divider ?? (mode === 'light' ? '#eceff1' : '#404040');
  const primaryMain = pickTone(preset.palette.primary, ['500', '600', '400', '700', '300'], '#2c3e50');
  const secondaryMain = pickTone(preset.palette.secondary, ['500', '600', '400', '700', '300'], '#8e44ad');
  const primaryLight = preset.palette.primary['300'] ?? lighten(primaryMain, 0.16);
  const primaryDark = preset.palette.primary['700'] ?? darken(primaryMain, 0.24);
  const secondaryLight = preset.palette.secondary['300'] ?? lighten(secondaryMain, 0.16);
  const secondaryDark = preset.palette.secondary['700'] ?? darken(secondaryMain, 0.24);

  return createTheme({
    palette: {
      mode,
      primary: {
        main: primaryMain,
        light: primaryLight,
        dark: primaryDark,
      },
      secondary: {
        main: secondaryMain,
        light: secondaryLight,
        dark: secondaryDark,
      },
      background: {
        default: bgBody,
        paper: bgSurface,
      },
      divider: borderColor,
      ...(customConfig.palette || {}),
    },
    typography: {
      fontFamily: [
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'Roboto',
        '"Helvetica Neue"',
        'Arial',
        'sans-serif',
      ].join(','),
      h1: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 600 },
      h2: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 600 },
      h3: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 600 },
      h4: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 600 },
      h5: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 600 },
      h6: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 600 },
      ...(customConfig.typography || {}),
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            fontSize: '15px',
            lineHeight: 1.6,
          },
          '.katex': {
            fontFamily: 'KaTeX_Main, Times New Roman, serif !important',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
          elevation1: {
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            borderRadius: 8,
            fontWeight: 600,
            letterSpacing: '0.5px',
          },
          contained: {
            boxShadow: '0 4px 10px rgba(44, 62, 80, 0.2)',
            '&:hover': {
              boxShadow: '0 6px 14px rgba(44, 62, 80, 0.3)',
              transform: 'translateY(-1px)',
            },
          },
        },
      },
      ...(customConfig.components || {}),
    },
    ...customConfig,
  });
}
