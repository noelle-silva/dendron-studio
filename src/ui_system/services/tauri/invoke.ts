import { invoke as tauriInvoke } from '@tauri-apps/api/core';

export async function invoke<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  try {
    const result = await tauriInvoke<T>(command, args);
    return result;
  } catch (error) {
    console.error(`Tauri invoke error [${command}]:`, error);
    throw error;
  }
}
