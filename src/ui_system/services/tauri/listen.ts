import { listen as tauriListen } from '@tauri-apps/api/event';
import type { UnlistenFn } from './types';

export async function listen<T>(
  event: string,
  callback: (payload: T) => void
): Promise<UnlistenFn> {
  try {
    const unlisten = await tauriListen<T>(event, (event) => {
      callback(event.payload);
    });
    return unlisten;
  } catch (error) {
    console.error(`Tauri listen error [${event}]:`, error);
    throw error;
  }
}
