import { convertFileSrc as tauriConvertFileSrc } from '@tauri-apps/api/core';

export function convertFileSrc(path: string, protocol?: string): string {
  return tauriConvertFileSrc(path, protocol);
}

