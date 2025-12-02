// Redux Slice for Keyboard Shortcuts

import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface KeyboardShortcut {
  id: number;
  action: string;
  key_combination: string | null;
  created_at: number;
  updated_at: number;
}

export interface KeyboardShortcutsState {
  shortcuts: Record<string, KeyboardShortcut>;
  loaded: boolean;
}

const initialState: KeyboardShortcutsState = {
  shortcuts: {},
  loaded: false,
};

const keyboardShortcutsSlice = createSlice({
  name: 'keyboardShortcuts',
  initialState,
  reducers: {
    // 加载所有快捷键配置
    loadShortcuts(state, action: PayloadAction<KeyboardShortcut[]>) {
      state.shortcuts = {};
      action.payload.forEach(shortcut => {
        state.shortcuts[shortcut.action] = shortcut;
      });
      state.loaded = true;
    },

    // 更新单个快捷键配置
    updateShortcut(state, action: PayloadAction<{ action: string; key_combination: string | null }>) {
      const shortcut = state.shortcuts[action.payload.action];
      if (shortcut) {
        shortcut.key_combination = action.payload.key_combination;
        shortcut.updated_at = Date.now() / 1000;
      }
    },

    // 重置状态
    resetState() {
      return initialState;
    },
  },
});

export const {
  loadShortcuts,
  updateShortcut,
  resetState,
} = keyboardShortcutsSlice.actions;

export default keyboardShortcutsSlice.reducer;
