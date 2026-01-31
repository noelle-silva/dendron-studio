import { invoke, Commands } from '@/ui_system/services/tauri';

export const database = {
  async query<T = any>(table: string, conditions?: any): Promise<T[]> {
    return invoke<T[]>(Commands.dbRead, { table, conditions });
  },

  async insert(table: string, data: any): Promise<number> {
    return invoke<number>(Commands.dbCreate, { table, data });
  },

  async update(table: string, id: number, data: any): Promise<void> {
    return invoke<void>(Commands.dbUpdate, { table, id, data });
  },

  async delete(table: string, id: number): Promise<void> {
    return invoke<void>(Commands.dbDelete, { table, id });
  },
};
