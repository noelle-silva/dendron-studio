import { invoke } from '@/ui_system/services/tauri';

export const database = {
  async query<T = any>(table: string, conditions?: any): Promise<T[]> {
    return invoke<T[]>('db_read', { table, conditions });
  },

  async insert(table: string, data: any): Promise<number> {
    return invoke<number>('db_create', { table, data });
  },

  async update(table: string, id: number, data: any): Promise<void> {
    return invoke<void>('db_update', { table, id, data });
  },

  async delete(table: string, id: number): Promise<void> {
    return invoke<void>('db_delete', { table, id });
  },
};
