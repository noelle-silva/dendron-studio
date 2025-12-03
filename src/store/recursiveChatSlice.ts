// Redux Slice for Recursive Chat

import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface RecursiveNode {
  id: string;
  conversation_id: number;
  parent_id: string | null;
  role: 'user' | 'ai' | 'draft';
  content: string;
  expanded: boolean;
  created_at: number;
  // AI 角色和模型信息（仅 AI 节点）
  ai_role_id?: number | null;
  model?: string | null;
  temp_model?: string | null;
  // 节点实际尺寸（用于智能布局）
  measured_width?: number;
  measured_height?: number;
  // 视角目标缩放（仅用于前端，不持久化）
  targetZoom?: number;
  // 流式传输状态（性能优化）
  isStreaming?: boolean;
}

export interface RecursiveConversation {
  id: number;
  title: string;
  created_at: number;
  updated_at: number;
}

export type EdgeStyleType = 'smoothstep' | 'default';

export interface RecursiveChatState {
  // 会话列表
  conversations: RecursiveConversation[];
  currentConversationId: number | null;

  // 节点数据
  nodes: Record<string, RecursiveNode>;
  selectedNodeId: string | null;

  // 性能优化：细粒度更新追踪
  nodeVersions: Record<string, number>;
  layoutVersion: number;

  // UI 状态
  leftSidebarCollapsed: boolean;
  rightSidebarCollapsed: boolean;
  edgeStyle: EdgeStyleType;

  // 草稿节点聚焦触发器
  focusDraftInputTrigger: number;
}

const initialState: RecursiveChatState = {
  conversations: [],
  currentConversationId: null,
  nodes: {},
  selectedNodeId: null,
  nodeVersions: {},
  layoutVersion: 0,
  leftSidebarCollapsed: (() => {
    try {
      const saved = localStorage.getItem('recursiveChat.leftSidebarCollapsed');
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  })(),
  rightSidebarCollapsed: (() => {
    try {
      const saved = localStorage.getItem('recursiveChat.rightSidebarCollapsed');
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  })(),
  edgeStyle: (() => {
    try {
      const saved = localStorage.getItem('recursiveChat.edgeStyle');
      return (saved as EdgeStyleType) || 'smoothstep';
    } catch {
      return 'smoothstep';
    }
  })(),
  focusDraftInputTrigger: 0,
};

const recursiveChatSlice = createSlice({
  name: 'recursiveChat',
  initialState,
  reducers: {
    // 会话管理
    loadConversations(state, action: PayloadAction<RecursiveConversation[]>) {
      state.conversations = action.payload;
    },

    setCurrentConversation(state, action: PayloadAction<number | null>) {
      state.currentConversationId = action.payload;
      state.nodes = {};
      state.nodeVersions = {};
      state.selectedNodeId = null;
      state.layoutVersion = 0;
    },

    updateConversationTitle(state, action: PayloadAction<{ id: number; title: string }>) {
      const conversation = state.conversations.find(c => c.id === action.payload.id);
      if (conversation) {
        conversation.title = action.payload.title;
      }
    },

    deleteConversation(state, action: PayloadAction<number>) {
      state.conversations = state.conversations.filter(c => c.id !== action.payload);
      if (state.currentConversationId === action.payload) {
        state.currentConversationId = null;
        state.nodes = {};
        state.selectedNodeId = null;
      }
    },

    // 节点管理
    loadNodes(state, action: PayloadAction<RecursiveNode[]>) {
      state.nodes = {};
      state.nodeVersions = {};
      action.payload.forEach(node => {
        state.nodes[node.id] = node;
        state.nodeVersions[node.id] = 0;
      });
      // 如果有节点但没有选中，选中第一个根节点
      if (action.payload.length > 0 && !state.selectedNodeId) {
        const rootNode = action.payload.find(n => n.parent_id === null);
        if (rootNode) {
          state.selectedNodeId = rootNode.id;
        }
      }
      state.layoutVersion++;
    },

    addNode(state, action: PayloadAction<RecursiveNode>) {
      state.nodes[action.payload.id] = action.payload;
      state.nodeVersions[action.payload.id] = 0;
      state.layoutVersion++;
    },

    updateNodeExpanded(state, action: PayloadAction<{ id: string; expanded: boolean }>) {
      const node = state.nodes[action.payload.id];
      if (node) {
        node.expanded = action.payload.expanded;
      }
    },

    // 批量更新节点展开状态
    batchUpdateNodeExpanded(state, action: PayloadAction<{ ids: string[]; expanded: boolean }>) {
      action.payload.ids.forEach(id => {
        const node = state.nodes[id];
        if (node) {
          node.expanded = action.payload.expanded;
        }
      });
    },

    updateNodeContent(state, action: PayloadAction<{ id: string; content: string }>) {
      const node = state.nodes[action.payload.id];
      if (node) {
        node.content = action.payload.content;
        // 更新版本号，实现细粒度订阅
        state.nodeVersions[action.payload.id] = (state.nodeVersions[action.payload.id] || 0) + 1;
        // 注意：不触发 layoutVersion，流式传输时不立即重新布局
      }
    },

    deleteNode(state, action: PayloadAction<string>) {
      delete state.nodes[action.payload];
      if (state.selectedNodeId === action.payload) {
        state.selectedNodeId = null;
      }
    },

    // 级联删除节点（删除节点及其所有子节点）
    deleteNodeCascade(state, action: PayloadAction<string>) {
      const nodeId = action.payload;

      // 递归收集要删除的节点ID
      const toDelete = [nodeId];
      let i = 0;
      while (i < toDelete.length) {
        const parentId = toDelete[i];
        Object.values(state.nodes).forEach(node => {
          if (node.parent_id === parentId) {
            toDelete.push(node.id);
          }
        });
        i++;
      }

      // 删除所有节点
      toDelete.forEach(id => {
        delete state.nodes[id];
      });

      // 如果删除了选中节点，清除选中状态
      if (toDelete.includes(state.selectedNodeId || '')) {
        state.selectedNodeId = null;
      }
    },

    // 保留子节点删除（仅删除节点，子节点连接到父节点）
    deleteNodeKeepChildren(state, action: PayloadAction<string>) {
      const nodeId = action.payload;
      const targetNode = state.nodes[nodeId];

      if (!targetNode) return;

      const targetParentId = targetNode.parent_id;

      // 更新所有直接子节点的 parent_id
      Object.values(state.nodes).forEach(node => {
        if (node.parent_id === nodeId) {
          node.parent_id = targetParentId;
        }
      });

      // 删除目标节点
      delete state.nodes[nodeId];

      // 如果删除了选中节点，清除选中状态
      if (state.selectedNodeId === nodeId) {
        state.selectedNodeId = null;
      }
    },

    // 更新节点尺寸
    updateNodeSize(state, action: PayloadAction<{ id: string; width: number; height: number }>) {
      const node = state.nodes[action.payload.id];
      if (node) {
        node.measured_width = action.payload.width;
        node.measured_height = action.payload.height;
        // 尺寸变化触发布局重算
        state.layoutVersion++;
      }
    },

    // 选中节点
    setSelectedNode(state, action: PayloadAction<string | null>) {
      state.selectedNodeId = action.payload;
    },

    // UI 状态
    toggleLeftSidebar(state) {
      state.leftSidebarCollapsed = !state.leftSidebarCollapsed;
      try {
        localStorage.setItem('recursiveChat.leftSidebarCollapsed', JSON.stringify(state.leftSidebarCollapsed));
      } catch (error) {
        console.error('Failed to save leftSidebarCollapsed to localStorage:', error);
      }
    },

    toggleRightSidebar(state) {
      state.rightSidebarCollapsed = !state.rightSidebarCollapsed;
      try {
        localStorage.setItem('recursiveChat.rightSidebarCollapsed', JSON.stringify(state.rightSidebarCollapsed));
      } catch (error) {
        console.error('Failed to save rightSidebarCollapsed to localStorage:', error);
      }
    },

    setEdgeStyle(state, action: PayloadAction<EdgeStyleType>) {
      state.edgeStyle = action.payload;
      try {
        localStorage.setItem('recursiveChat.edgeStyle', action.payload);
      } catch (error) {
        console.error('Failed to save edgeStyle to localStorage:', error);
      }
    },

    // 触发草稿节点输入框聚焦
    focusDraftInput(state) {
      state.focusDraftInputTrigger = Date.now();
    },

    // 设置节点流式传输状态
    setNodeStreaming(state, action: PayloadAction<{ id: string; isStreaming: boolean }>) {
      const node = state.nodes[action.payload.id];
      if (node) {
        node.isStreaming = action.payload.isStreaming;
        state.nodeVersions[action.payload.id] = (state.nodeVersions[action.payload.id] || 0) + 1;
      }
    },

    // 标记流式传输完成（触发布局重算）
    markNodeStreamingComplete(state, action: PayloadAction<string>) {
      const node = state.nodes[action.payload];
      if (node) {
        node.isStreaming = false;
        state.nodeVersions[action.payload] = (state.nodeVersions[action.payload] || 0) + 1;
        state.layoutVersion++;
      }
    },

    // 重置状态
    resetState() {
      return initialState;
    },
  },
});

export const {
  loadConversations,
  setCurrentConversation,
  updateConversationTitle,
  deleteConversation,
  loadNodes,
  addNode,
  updateNodeExpanded,
  batchUpdateNodeExpanded,
  updateNodeContent,
  deleteNode,
  deleteNodeCascade,
  deleteNodeKeepChildren,
  updateNodeSize,
  setSelectedNode,
  toggleLeftSidebar,
  toggleRightSidebar,
  setEdgeStyle,
  focusDraftInput,
  setNodeStreaming,
  markNodeStreamingComplete,
  resetState,
} = recursiveChatSlice.actions;

export default recursiveChatSlice.reducer;
