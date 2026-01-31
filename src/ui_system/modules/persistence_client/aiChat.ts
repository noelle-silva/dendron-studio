// AI 聊天管理客户端

import { invoke, Commands } from '../../services/tauri';
import type { Conversation, Message } from './chatTypes';

/**
 * 创建新会话
 */
export async function createConversation(
  roleId: number,
  title?: string
): Promise<number> {
  return invoke<number>(Commands.createConversation, {
    roleId,
    title: title || null,
  });
}

/**
 * 获取指定角色的所有会话
 */
export async function getConversationsByRole(
  roleId: number
): Promise<Conversation[]> {
  return invoke<Conversation[]>(Commands.getConversationsByRole, {
    roleId,
  });
}

/**
 * 获取单个会话详情
 */
export async function getConversation(
  conversationId: number
): Promise<Conversation> {
  return invoke<Conversation>(Commands.getConversation, {
    conversationId,
  });
}

/**
 * 更新会话标题
 */
export async function updateConversationTitle(
  conversationId: number,
  title: string
): Promise<void> {
  return invoke(Commands.updateConversationTitle, {
    conversationId,
    title,
  });
}

/**
 * 删除会话
 */
export async function deleteConversation(
  conversationId: number
): Promise<void> {
  return invoke(Commands.deleteConversation, {
    conversationId,
  });
}

/**
 * 获取会话的所有消息
 */
export async function getMessages(
  conversationId: number
): Promise<Message[]> {
  return invoke<Message[]>(Commands.getMessages, {
    conversationId,
  });
}
