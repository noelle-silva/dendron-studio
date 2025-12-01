export interface Provider {
  id: number;
  name: string;
  baseUrl: string;
  protocol: string;
  apiKey: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ProviderData {
  name: string;
  baseUrl: string;
  protocol: string;
  apiKey: string;
  isActive?: boolean;
}

export interface Role {
  id: number;
  name: string;
  systemPrompt: string;
  avatarPath?: string;
  providerId: number;
  model: string;
  temperature?: number;
  maxTokens?: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RoleData {
  name: string;
  systemPrompt: string;
  avatarPath?: string;
  providerId: number;
  model: string;
  temperature?: number;
  maxTokens?: number;
  isActive?: boolean;
}
