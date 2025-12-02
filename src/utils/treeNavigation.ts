import type { RecursiveNode } from '@/store/recursiveChatSlice';

/**
 * 方向键导航算法
 * 基于空间位置找到指定方向上最近的节点
 */
export function findNextNodeInDirection(
  currentNodeId: string,
  direction: 'up' | 'down' | 'left' | 'right',
  nodes: Record<string, RecursiveNode>,
  positions: Map<string, { x: number; y: number }>
): string | null {

  const currentPos = positions.get(currentNodeId);
  if (!currentPos) return null;

  const candidates: Array<{ nodeId: string; score: number }> = [];

  // 遍历所有其他节点
  Object.keys(nodes).forEach(nodeId => {
    if (nodeId === currentNodeId) return;

    const pos = positions.get(nodeId);
    if (!pos) return;

    const dx = pos.x - currentPos.x;
    const dy = pos.y - currentPos.y;

    // 根据方向筛选候选节点
    let isCandidate = false;
    let primaryDistance = 0;
    let secondaryDistance = 0;

    switch (direction) {
      case 'right':
        // 必须在右边 (dx > 0)
        if (dx > 0) {
          isCandidate = true;
          primaryDistance = dx;           // 主要距离：水平距离
          secondaryDistance = Math.abs(dy); // 次要距离：垂直偏移
        }
        break;

      case 'left':
        if (dx < 0) {
          isCandidate = true;
          primaryDistance = -dx;
          secondaryDistance = Math.abs(dy);
        }
        break;

      case 'down':
        // 必须在下方 (dy > 0)
        if (dy > 0) {
          isCandidate = true;
          primaryDistance = dy;
          secondaryDistance = Math.abs(dx);
        }
        break;

      case 'up':
        if (dy < 0) {
          isCandidate = true;
          primaryDistance = -dy;
          secondaryDistance = Math.abs(dx);
        }
        break;
    }

    if (isCandidate) {
      // 计算综合评分：主要距离 + 次要距离的权重
      // 更偏向主方向上近的节点，但也考虑垂直偏移
      const score = primaryDistance + secondaryDistance * 0.5;
      candidates.push({ nodeId, score });
    }
  });

  // 没有候选节点
  if (candidates.length === 0) return null;

  // 选择评分最低（最近）的节点
  candidates.sort((a, b) => a.score - b.score);
  return candidates[0].nodeId;
}
