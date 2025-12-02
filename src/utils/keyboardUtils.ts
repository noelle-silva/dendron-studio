// 键盘快捷键工具函数

import type { RecursiveNode } from '@/store/recursiveChatSlice';

/**
 * 构建快捷键组合字符串
 * @param event 键盘事件
 * @returns 快捷键组合字符串,如 'ctrl+e', 'ctrl+shift+e'
 */
export function buildKeyCombination(event: KeyboardEvent): string {
  const parts: string[] = [];

  // 添加修饰键
  if (event.ctrlKey || event.metaKey) parts.push('ctrl');  // Mac 的 Cmd 键也映射为 ctrl
  if (event.shiftKey) parts.push('shift');
  if (event.altKey) parts.push('alt');

  // 添加主键
  const key = event.key.toLowerCase();

  // 排除修饰键本身
  if (!['control', 'shift', 'alt', 'meta'].includes(key)) {
    // 特殊键名映射
    const keyMap: Record<string, string> = {
      ' ': 'space',
      'enter': 'enter',
      'escape': 'esc',
      'arrowup': 'up',
      'arrowdown': 'down',
      'arrowleft': 'left',
      'arrowright': 'right',
    };

    parts.push(keyMap[key] || key);
  }

  return parts.join('+');
}

/**
 * 获取节点的所有祖先节点ID
 * @param nodeId 节点ID
 * @param nodes 所有节点的映射
 * @returns 祖先节点ID数组(不包含节点本身)
 */
export function getAncestorNodeIds(
  nodeId: string,
  nodes: Record<string, RecursiveNode>
): string[] {
  const ancestors: string[] = [];
  let current = nodes[nodeId];

  while (current?.parent_id) {
    ancestors.push(current.parent_id);
    current = nodes[current.parent_id];
  }

  return ancestors;
}

/**
 * 获取节点的上下文通路(节点本身 + 所有祖先)
 * @param nodeId 节点ID
 * @param nodes 所有节点的映射
 * @returns 上下文通路节点ID数组(包含节点本身)
 */
export function getContextPath(
  nodeId: string,
  nodes: Record<string, RecursiveNode>
): string[] {
  return [nodeId, ...getAncestorNodeIds(nodeId, nodes)];
}

/**
 * 获取所有节点ID
 * @param nodes 所有节点的映射
 * @returns 所有节点ID数组
 */
export function getAllNodeIds(nodes: Record<string, RecursiveNode>): string[] {
  return Object.keys(nodes);
}

/**
 * 获取节点的兄弟节点ID列表
 * @param nodeId 节点ID
 * @param nodes 所有节点的映射
 * @returns 兄弟节点ID数组
 */
export function getSiblingNodeIds(
  nodeId: string,
  nodes: Record<string, RecursiveNode>
): string[] {
  const node = nodes[nodeId];
  if (!node) return [];

  return Object.values(nodes)
    .filter(n => n.parent_id === node.parent_id && n.id !== nodeId)
    .map(n => n.id);
}
