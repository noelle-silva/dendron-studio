import { createTheme, Theme } from '@mui/material/styles';
import type { ThemeMode, ThemeConfig } from './types';

let customConfig: ThemeConfig = {};

export function configureTheme(config: ThemeConfig): void {
  customConfig = config;
}

export function createAppTheme(mode: ThemeMode): Theme {
  const primaryColor = '#2c3e50';
  const accentColor = '#8e44ad';
  const bgBody = mode === 'light' ? '#f8f9fa' : '#1a1a1a';
  const bgSurface = mode === 'light' ? '#ffffff' : '#2d2d2d';
  const borderColor = mode === 'light' ? '#eceff1' : '#404040';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: primaryColor,
      },
      secondary: {
        main: accentColor,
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
