import { invoke } from '@/ui_system/services/tauri';
import type { Provider, ProviderData, Role, RoleData } from './types';

export const aiConfig = {
  async getProviders(activeOnly: boolean = true): Promise<Provider[]> {
    const rawData = await invoke<any[]>('get_ai_providers', { activeOnly });
    return rawData.map((item) => ({
      id: item.id,
      name: item.name,
      baseUrl: item.base_url,
      protocol: item.protocol,
      apiKey: item.api_key,
      isActive: Boolean(item.is_active),
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    }));
  },

  async createProvider(data: ProviderData): Promise<number> {
    return invoke<number>('create_ai_provider', {
      name: data.name,
      baseUrl: data.baseUrl,
      protocol: data.protocol,
      apiKey: data.apiKey,
    });
  },

  async updateProvider(id: number, data: Partial<ProviderData>): Promise<void> {
    return invoke<void>('update_ai_provider', {
      id,
      name: data.name,
      baseUrl: data.baseUrl,
      protocol: data.protocol,
      apiKey: data.apiKey,
      isActive: data.isActive,
    });
  },

  async deleteProvider(id: number): Promise<void> {
    return invoke<void>('delete_ai_provider', { id });
  },

  async getRoles(activeOnly: boolean = true): Promise<Role[]> {
    const rawData = await invoke<any[]>('get_ai_roles', { activeOnly });
    return rawData.map((item) => ({
      id: item.id,
      name: item.name,
      systemPrompt: item.system_prompt,
      avatarPath: item.avatar_path,
      providerId: item.provider_id,
      model: item.model,
      temperature: item.temperature,
      maxTokens: item.max_tokens,
      isActive: Boolean(item.is_active),
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    }));
  },

  async createRole(data: RoleData): Promise<number> {
    return invoke<number>('create_ai_role', {
      name: data.name,
      systemPrompt: data.systemPrompt,
      providerId: data.providerId,
      model: data.model,
      temperature: data.temperature,
      maxTokens: data.maxTokens,
      avatarPath: data.avatarPath,
    });
  },

  async updateRole(id: number, data: Partial<RoleData>): Promise<void> {
    return invoke<void>('update_ai_role', {
      id,
      name: data.name,
      systemPrompt: data.systemPrompt,
      providerId: data.providerId,
      model: data.model,
      temperature: data.temperature,
      maxTokens: data.maxTokens,
      avatarPath: data.avatarPath,
      isActive: data.isActive,
    });
  },

  async deleteRole(id: number): Promise<void> {
    return invoke<void>('delete_ai_role', { id });
  },
};
