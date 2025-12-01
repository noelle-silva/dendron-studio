// Redux Slice for AI Chat

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Conversation, Message } from '@/ui_system/modules/persistence_client/chatTypes';
import type { Role } from '@/ui_system/modules/persistence_client/types';

export interface ChatState {
  // 角色相关
  selectedRoleId: number | null;
  availableRoles: Role[];

  // 会话相关
  conversations: Conversation[];
  currentConversationId: number | null;

  // 消息相关
  messages: Message[];
  streamingMessage: string;
  isStreaming: boolean;

  // UI 状态
  rightSidebarCollapsed: boolean;
}

const initialState: ChatState = {
  selectedRoleId: null,
  availableRoles: [],
  conversations: [],
  currentConversationId: null,
  messages: [],
  streamingMessage: '',
  isStreaming: false,
  rightSidebarCollapsed: false,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    // 设置可用角色列表
    setAvailableRoles(state, action: PayloadAction<Role[]>) {
      state.availableRoles = action.payload;
    },

    // 切换角色
    setSelectedRole(state, action: PayloadAction<number>) {
      state.selectedRoleId = action.payload;
      // 切换角色时清空当前会话和消息
      state.currentConversationId = null;
      state.messages = [];
      state.conversations = [];
    },

    // 加载会话列表
    loadConversations(state, action: PayloadAction<Conversation[]>) {
      state.conversations = action.payload;
    },

    // 设置当前会话
    setCurrentConversation(state, action: PayloadAction<number>) {
      state.currentConversationId = action.payload;
    },

    // 加载消息列表
    loadMessages(state, action: PayloadAction<Message[]>) {
      state.messages = action.payload;
      state.streamingMessage = '';
    },

    // 添加新消息
    appendMessage(state, action: PayloadAction<Message>) {
      state.messages.push(action.payload);
    },

    // 开始流式响应
    startStreaming(state) {
      state.isStreaming = true;
      state.streamingMessage = '';
    },

    // 追加流式内容
    appendStreamChunk(state, action: PayloadAction<string>) {
      state.streamingMessage += action.payload;
    },

    // 完成流式响应
    completeStream(state, action: PayloadAction<Message>) {
      state.isStreaming = false;
      state.messages.push(action.payload);
      state.streamingMessage = '';
    },

    // 流式错误
    streamError(state) {
      state.isStreaming = false;
      state.streamingMessage = '';
    },

    // 切换右侧栏
    toggleRightSidebar(state) {
      state.rightSidebarCollapsed = !state.rightSidebarCollapsed;
    },

    // 添加会话到列表顶部
    prependConversation(state, action: PayloadAction<Conversation>) {
      state.conversations.unshift(action.payload);
    },

    // 更新会话（用于更新 updated_at 后重新排序）
    updateConversation(state, action: PayloadAction<Conversation>) {
      const index = state.conversations.findIndex(c => c.id === action.payload.id);
      if (index !== -1) {
        state.conversations.splice(index, 1);
      }
      state.conversations.unshift(action.payload);
    },

    // 删除会话
    removeConversation(state, action: PayloadAction<number>) {
      state.conversations = state.conversations.filter(c => c.id !== action.payload);
      if (state.currentConversationId === action.payload) {
        state.currentConversationId = null;
        state.messages = [];
      }
    },
  },
});

export const {
  setAvailableRoles,
  setSelectedRole,
  loadConversations,
  setCurrentConversation,
  loadMessages,
  appendMessage,
  startStreaming,
  appendStreamChunk,
  completeStream,
  streamError,
  toggleRightSidebar,
  prependConversation,
  updateConversation,
  removeConversation,
} = chatSlice.actions;

export default chatSlice.reducer;
