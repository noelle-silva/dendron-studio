import { invoke } from '@/ui_system/services/tauri';

export const file = {
  async write(type: string, name: string, data: Uint8Array): Promise<string> {
    return invoke<string>('file_write', { type, name, data: Array.from(data) });
  },

  async read(path: string): Promise<Uint8Array> {
    const data = await invoke<number[]>('file_read', { path });
    return new Uint8Array(data);
  },

  async delete(path: string): Promise<void> {
    return invoke<void>('file_delete', { path });
  },
};
