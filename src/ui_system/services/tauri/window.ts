import { getCurrentWindow as tauriGetCurrentWindow } from '@tauri-apps/api/window';

export function getCurrentWindow() {
  return tauriGetCurrentWindow();
}

