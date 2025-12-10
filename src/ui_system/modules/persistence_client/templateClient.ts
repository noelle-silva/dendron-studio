import { invoke } from '@/ui_system/services/tauri';
import type { Template, TemplateData } from './aiToolTypes';

export const templateClient = {
  async getTemplates(): Promise<Template[]> {
    const rawData = await invoke<any[]>('get_prompt_templates', {});
    return rawData.map((item) => ({
      id: item.id,
      name: item.name,
      content: item.content,
      created_at: item.created_at,
      updated_at: item.updated_at,
    }));
  },

  async createTemplate(data: TemplateData): Promise<number> {
    return invoke<number>('create_prompt_template', {
      name: data.name,
      content: data.content,
    });
  },

  async updateTemplate(id: number, data: Partial<TemplateData>): Promise<void> {
    return invoke<void>('update_prompt_template', {
      id,
      name: data.name,
      content: data.content,
    });
  },

  async deleteTemplate(id: number): Promise<void> {
    return invoke<void>('delete_prompt_template', { id });
  },
};
