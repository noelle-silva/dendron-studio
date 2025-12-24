// 细粒度 Selectors for Recursive Chat
// 用于优化组件订阅，实现局部更新

import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/ui_system/modules/store_module/store';
import type { RecursiveNode } from './recursiveChatSlice';

// ============================================
// 节点相关 Selectors
// ============================================

// 获取单个节点（带版本号优化）- 使用工厂函数支持参数化
export const makeSelectNode = () =>
  createSelector(
    [
      (state: RootState) => state.recursiveChat.nodes,
      (state: RootState) => state.recursiveChat.nodeVersions,
      (_: RootState, nodeId: string) => nodeId,
    ],
    (nodes, versions, nodeId) => ({
      node: nodes[nodeId],
      version: versions[nodeId] || 0,
    })
  );

// 获取所有节点ID（用于 React Flow 节点列表）
export const selectAllNodeIds = createSelector(
  [(state: RootState) => state.recursiveChat.nodes],
  (nodes) => Object.keys(nodes)
);

// 获取所有节点（仅在必要时使用）
export const selectAllNodes = (state: RootState) => state.recursiveChat.nodes;

// ============================================
// 布局相关 Selectors
// ============================================

// 获取布局版本（用于触发重新布局）
export const selectLayoutVersion = (state: RootState) =>
  state.recursiveChat.layoutVersion;

// ============================================
// 选中状态 Selectors
// ============================================

// 获取选中节点ID
export const selectSelectedNodeId = (state: RootState) =>
  state.recursiveChat.selectedNodeId;

// 获取选中节点
export const selectSelectedNode = createSelector(
  [
    (state: RootState) => state.recursiveChat.nodes,
    (state: RootState) => state.recursiveChat.selectedNodeId,
  ],
  (nodes, selectedNodeId) => (selectedNodeId ? nodes[selectedNodeId] : null)
);

// ============================================
// UI 状态 Selectors
// ============================================

export const selectLeftSidebarCollapsed = (state: RootState) =>
  state.recursiveChat.leftSidebarCollapsed;

export const selectRightSidebarCollapsed = (state: RootState) =>
  state.recursiveChat.rightSidebarCollapsed;

export const selectEdgeStyle = (state: RootState) =>
  state.recursiveChat.edgeStyle;

// ============================================
// 会话相关 Selectors
// ============================================

export const selectConversations = (state: RootState) =>
  state.recursiveChat.conversations;

export const selectCurrentConversationId = (state: RootState) =>
  state.recursiveChat.currentConversationId;

// ============================================
// 工具函数 Selectors
// ============================================

// 检查节点是否在选中节点的路径上
export const makeSelectIsNodeInPath = () =>
  createSelector(
    [
      (state: RootState) => state.recursiveChat.nodes,
      (state: RootState) => state.recursiveChat.selectedNodeId,
      (_: RootState, nodeId: string) => nodeId,
    ],
    (nodes, selectedNodeId, nodeId) => {
      if (!selectedNodeId) return false;

      let current: RecursiveNode | undefined = nodes[selectedNodeId];
      while (current) {
        if (current.id === nodeId) return true;
        current = current.parent_id ? nodes[current.parent_id] : undefined;
      }
      return false;
    }
  );

// 获取节点的子节点ID列表
export const makeSelectNodeChildren = () =>
  createSelector(
    [
      (state: RootState) => state.recursiveChat.nodes,
      (_: RootState, nodeId: string) => nodeId,
    ],
    (nodes, nodeId) => {
      return (Object.values(nodes) as RecursiveNode[])
        .filter((node: RecursiveNode) => node.parent_id === nodeId)
        .map((node: RecursiveNode) => node.id);
    }
  );
