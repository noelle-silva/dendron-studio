import { createContext, useState, useMemo, ReactNode, useEffect } from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { createAppTheme, DEFAULT_COLOR_PRESET } from './themeConfig';
import type { ThemeMode, ThemeContextValue, ColorPreset } from './types';

const THEME_STORAGE_KEY = 'app-theme-mode';
const PRESETS_STORAGE_KEY = 'app-theme-color-presets';
const ACTIVE_PRESET_STORAGE_KEY = 'app-theme-active-preset';

export const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [mode, setMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return (saved === 'light' || saved === 'dark') ? saved : 'light';
  });
  const [presets, setPresets] = useState<ColorPreset[]>(() => {
    try {
      const saved = localStorage.getItem(PRESETS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) as ColorPreset[] : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_COLOR_PRESET];
    } catch (error) {
      console.error('Failed to read color presets from storage:', error);
      return [DEFAULT_COLOR_PRESET];
    }
  });
  const [activePresetId, setActivePresetId] = useState<string>(() => {
    const saved = localStorage.getItem(ACTIVE_PRESET_STORAGE_KEY);
    return saved || DEFAULT_COLOR_PRESET.id;
  });

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  }, [mode]);

  useEffect(() => {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
  }, [presets]);

  useEffect(() => {
    localStorage.setItem(ACTIVE_PRESET_STORAGE_KEY, activePresetId);
  }, [activePresetId]);

  const activePreset = useMemo(() => {
    const found = presets.find((preset) => preset.id === activePresetId);
    return found || presets[0] || DEFAULT_COLOR_PRESET;
  }, [activePresetId, presets]);

  const theme = useMemo(
    () => createAppTheme(mode, activePreset),
    [mode, activePreset]
  );

  const setActivePreset = (presetId: string) => {
    const target = presets.find((preset) => preset.id === presetId);
    if (!target) return;
    setActivePresetId(presetId);
    setMode(target.mode);
  };

  const upsertPreset = (preset: ColorPreset) => {
    setPresets((prev) => {
      const exists = prev.findIndex((item) => item.id === preset.id);
      if (exists === -1) {
        return [...prev, preset];
      }
      const next = [...prev];
      next[exists] = preset;
      return next;
    });
    setActivePresetId(preset.id);
    setMode(preset.mode);
  };

  const deletePreset = (presetId: string) => {
    if (presetId === DEFAULT_COLOR_PRESET.id) return;
    setPresets((prev) => {
      const filtered = prev.filter((preset) => preset.id !== presetId);
      return filtered.length > 0 ? filtered : [DEFAULT_COLOR_PRESET];
    });
    setActivePresetId((prevId) => {
      if (prevId === presetId) {
        return DEFAULT_COLOR_PRESET.id;
      }
      return prevId;
    });
  };

  const contextValue: ThemeContextValue = useMemo(
    () => ({
      theme,
      mode,
      setTheme: setMode,
      toggleTheme: () => setMode((prev) => (prev === 'light' ? 'dark' : 'light')),
      presets,
      activePreset,
      setActivePreset,
      upsertPreset,
      deletePreset,
    }),
    [theme, mode, presets, activePreset]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
}
