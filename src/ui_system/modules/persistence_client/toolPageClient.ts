import { invoke, Commands } from '@/ui_system/services/tauri';
import type { ToolPage, ToolPageData } from './aiToolTypes';

export const toolPageClient = {
  async getToolPages(): Promise<ToolPage[]> {
    const rawData = await invoke<any[]>(Commands.getToolPages, {});
    return rawData.map((item) => ({
      id: item.id,
      name: item.name,
      template_ids: JSON.parse(item.template_ids || '[]'),
      created_at: item.created_at,
      updated_at: item.updated_at,
    }));
  },

  async createToolPage(data: ToolPageData): Promise<number> {
    return invoke<number>(Commands.createToolPage, {
      name: data.name,
      templateIds: JSON.stringify(data.template_ids),
    });
  },

  async updateToolPage(id: number, data: Partial<ToolPageData>): Promise<void> {
    return invoke<void>(Commands.updateToolPage, {
      id,
      name: data.name,
      templateIds: data.template_ids ? JSON.stringify(data.template_ids) : undefined,
    });
  },

  async deleteToolPage(id: number): Promise<void> {
    return invoke<void>(Commands.deleteToolPage, { id });
  },
};
