// AI 聊天数据类型定义

/**
 * 会话信息（包含角色名称）
 */
export interface Conversation {
  id: number;
  role_id: number;
  role_name: string;
  title: string | null;
  created_at: number;
  updated_at: number;
}

/**
 * 消息
 */
export interface Message {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant' | 'error';
  content: string;
  image_paths: string[] | null;
  created_at: number;
}

/**
 * 创建会话参数
 */
export interface CreateConversationParams {
  role_id: number;
  title?: string;
}

/**
 * 发送消息参数
 */
export interface SendMessageParams {
  conversation_id: number;
  user_message: string;
  image_paths?: string[];
}

/**
 * 消息完成事件 payload
 */
export interface MessageCompletePayload {
  assistant_message_id: number;
  conversation_id: number;
}
