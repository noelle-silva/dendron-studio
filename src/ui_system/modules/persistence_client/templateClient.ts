import { invoke, Commands } from '@/ui_system/services/tauri';
import type { Template, TemplateData } from './aiToolTypes';

export const templateClient = {
  async getTemplates(): Promise<Template[]> {
    const rawData = await invoke<any[]>(Commands.getPromptTemplates, {});
    return rawData.map((item) => ({
      id: item.id,
      name: item.name,
      content: item.content,
      created_at: item.created_at,
      updated_at: item.updated_at,
    }));
  },

  async createTemplate(data: TemplateData): Promise<number> {
    return invoke<number>(Commands.createPromptTemplate, {
      name: data.name,
      content: data.content,
    });
  },

  async updateTemplate(id: number, data: Partial<TemplateData>): Promise<void> {
    return invoke<void>(Commands.updatePromptTemplate, {
      id,
      name: data.name,
      content: data.content,
    });
  },

  async deleteTemplate(id: number): Promise<void> {
    return invoke<void>(Commands.deletePromptTemplate, { id });
  },
};
