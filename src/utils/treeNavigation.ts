import type { RecursiveNode } from '@/store/recursiveChatSlice';

/**
 * 计算节点的层级深度
 */
function calculateNodeDepth(
  nodeId: string,
  nodes: Record<string, RecursiveNode>
): number {
  let depth = 0;
  let current = nodes[nodeId];

  while (current?.parent_id) {
    depth++;
    current = nodes[current.parent_id];
  }

  return depth;
}

/**
 * 方向键导航算法 (严格版: 左右只按父子关系,上下只在同层级)
 */
export function findNextNodeInDirection(
  currentNodeId: string,
  direction: 'up' | 'down' | 'left' | 'right',
  nodes: Record<string, RecursiveNode>,
  positions: Map<string, { x: number; y: number }>
): string | null {

  const currentNode = nodes[currentNodeId];
  const currentPos = positions.get(currentNodeId);
  if (!currentPos || !currentNode) return null;

  const currentDepth = calculateNodeDepth(currentNodeId, nodes);

  switch (direction) {
    case 'right': {
      // 右箭头: 只跳到自己的直接子节点
      const children = Object.values(nodes).filter(n => n.parent_id === currentNodeId);

      if (children.length === 0) return null;

      // 选择垂直距离最近的子节点
      const childrenWithPos = children
        .map(child => ({
          node: child,
          pos: positions.get(child.id)
        }))
        .filter(item => item.pos);

      if (childrenWithPos.length === 0) return null;

      childrenWithPos.sort((a, b) => {
        const dyA = Math.abs(a.pos!.y - currentPos.y);
        const dyB = Math.abs(b.pos!.y - currentPos.y);
        return dyA - dyB;
      });

      return childrenWithPos[0].node.id;
    }

    case 'left': {
      // 左箭头: 只跳到自己的父节点
      if (!currentNode.parent_id) return null;
      return currentNode.parent_id;
    }

    case 'down': {
      // 下箭头: 只在同层级找下方最近的节点
      const sameLevelNodes = Object.values(nodes).filter(n => {
        if (n.id === currentNodeId) return false;
        return calculateNodeDepth(n.id, nodes) === currentDepth;
      });

      const candidates = sameLevelNodes
        .map(node => ({
          node,
          pos: positions.get(node.id)
        }))
        .filter(item => {
          if (!item.pos) return false;
          // 必须在下方
          return item.pos.y > currentPos.y;
        });

      if (candidates.length === 0) return null;

      // 选择垂直距离最近的
      candidates.sort((a, b) => {
        const dyA = a.pos!.y - currentPos.y;
        const dyB = b.pos!.y - currentPos.y;
        return dyA - dyB;
      });

      return candidates[0].node.id;
    }

    case 'up': {
      // 上箭头: 只在同层级找上方最近的节点
      const sameLevelNodes = Object.values(nodes).filter(n => {
        if (n.id === currentNodeId) return false;
        return calculateNodeDepth(n.id, nodes) === currentDepth;
      });

      const candidates = sameLevelNodes
        .map(node => ({
          node,
          pos: positions.get(node.id)
        }))
        .filter(item => {
          if (!item.pos) return false;
          // 必须在上方
          return item.pos.y < currentPos.y;
        });

      if (candidates.length === 0) return null;

      // 选择垂直距离最近的
      candidates.sort((a, b) => {
        const dyA = currentPos.y - a.pos!.y;
        const dyB = currentPos.y - b.pos!.y;
        return dyA - dyB;
      });

      return candidates[0].node.id;
    }

    default:
      return null;
  }
}
