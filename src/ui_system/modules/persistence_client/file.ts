import { invoke, Commands } from '@/ui_system/services/tauri';

export const file = {
  async write(type: string, name: string, data: Uint8Array): Promise<string> {
    return invoke<string>(Commands.fileWrite, { type, name, data: Array.from(data) });
  },

  async read(path: string): Promise<Uint8Array> {
    const data = await invoke<number[]>(Commands.fileRead, { path });
    return new Uint8Array(data);
  },

  async delete(path: string): Promise<void> {
    return invoke<void>(Commands.fileDelete, { path });
  },
};
