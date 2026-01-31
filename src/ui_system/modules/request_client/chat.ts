import { invoke, Commands } from '@/ui_system/services/tauri';
import type { SendOptions } from './types';

export async function sendMessage(
  roleId: number,
  message: string,
  _options?: SendOptions
): Promise<string> {
  return invoke<string>(Commands.sendChatMessage, {
    roleId,
    userMessage: message
  });
}

export async function getModels(providerId: number): Promise<string[]> {
  return invoke<string[]>(Commands.getAvailableModels, { providerId });
}

/**
 * 发送会话消息（非流式）
 *
 * @param conversationId 会话 ID
 * @param message 用户消息
 * @param imagePaths 图片路径（可选）
 * @returns AI 的回复内容
 */
export async function sendConversationMessage(
  conversationId: number,
  message: string,
  imagePaths?: string[]
): Promise<string> {
  return invoke<string>(Commands.sendConversationMessage, {
    conversationId,
    userMessage: message,
    imagePaths: imagePaths || [],
  });
}

/**
 * 发送会话消息（流式）
 * 通过事件监听获取流式响应和完成通知
 *
 * @param conversationId 会话 ID
 * @param message 用户消息
 * @param imagePaths 图片路径（可选）
 */
export async function sendConversationMessageStream(
  conversationId: number,
  message: string,
  imagePaths?: string[]
): Promise<void> {
  return invoke(Commands.sendConversationMessageStream, {
    conversationId,
    userMessage: message,
    imagePaths: imagePaths || [],
  });
}

/**
 * 发送递归节点消息（流式）
 * 通过事件监听获取流式响应和完成通知
 *
 * @param nodeId 用户节点 ID
 * @param roleId AI 角色 ID
 * @param tempModel 临时模型（可选，用于覆盖角色默认模型）
 */
export async function sendRecursiveNodeMessageStream(
  nodeId: string,
  roleId: number,
  tempModel?: string | null
): Promise<void> {
  return invoke(Commands.sendRecursiveNodeMessageStream, {
    nodeId,
    roleId,
    tempModel: tempModel || null,
  });
}

/**
 * 直接发送消息（非流式，不依赖角色/会话系统）
 *
 * @param providerId AI 供应商 ID
 * @param model 模型名称
 * @param systemPrompt 系统提示词
 * @param userMessage 用户消息
 * @param temperature 温度参数（可选）
 * @param maxTokens 最大token数（可选）
 * @returns AI 的回复内容
 */
export async function sendDirectMessage(
  providerId: number,
  model: string,
  systemPrompt: string,
  userMessage: string,
  temperature?: number,
  maxTokens?: number
): Promise<string> {
  return invoke<string>(Commands.sendDirectMessage, {
    providerId,
    model,
    systemPrompt,
    userMessage,
    temperature: temperature ?? null,
    maxTokens: maxTokens ?? null,
  });
}

/**
 * 直接发送消息（流式，不依赖角色/会话系统）
 * 通过事件监听获取流式响应和完成通知
 *
 * @param providerId AI 供应商 ID
 * @param model 模型名称
 * @param systemPrompt 系统提示词
 * @param userMessage 用户消息
 * @param temperature 温度参数（可选）
 * @param maxTokens 最大token数（可选）
 */
export async function sendDirectMessageStream(
  providerId: number,
  model: string,
  systemPrompt: string,
  userMessage: string,
  temperature?: number,
  maxTokens?: number
): Promise<void> {
  return invoke(Commands.sendDirectMessageStream, {
    providerId,
    model,
    systemPrompt,
    userMessage,
    temperature: temperature ?? null,
    maxTokens: maxTokens ?? null,
  });
}
