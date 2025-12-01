import { emit as tauriEmit } from '@tauri-apps/api/event';

export async function emit(event: string, payload?: unknown): Promise<void> {
  try {
    await tauriEmit(event, payload);
  } catch (error) {
    console.error(`Tauri emit error [${event}]:`, error);
    throw error;
  }
}
