import { invoke } from '@/ui_system/services/tauri';
import type { SendOptions } from './types';

export async function sendMessage(
  roleId: number,
  message: string,
  _options?: SendOptions
): Promise<string> {
  return invoke<string>('send_chat_message', {
    roleId,
    userMessage: message
  });
}

export async function getModels(providerId: number): Promise<string[]> {
  return invoke<string[]>('get_available_models', { providerId });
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
  return invoke<string>('send_conversation_message', {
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
  return invoke('send_conversation_message_stream', {
    conversationId,
    userMessage: message,
    imagePaths: imagePaths || [],
  });
}
