import type { RecursiveNode } from '@/store/recursiveChatSlice';

// 树形自动布局算法（类似思维导图）
export function calculateTreeLayout(nodes: Record<string, RecursiveNode>): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();

  // 配置
  const NODE_WIDTH = 300;
  const NODE_HEIGHT = 120;
  const HORIZONTAL_GAP = 80;
  const VERTICAL_GAP = 40;
  const ROOT_X = 100;
  const ROOT_Y = 300;

  // 找到所有根节点
  const nodesList = Object.values(nodes);
  const rootNodes = nodesList.filter(n => !n.parent_id);

  if (rootNodes.length === 0) return positions;

  // 构建子节点映射
  const childrenMap = new Map<string, RecursiveNode[]>();
  nodesList.forEach(node => {
    if (node.parent_id) {
      const children = childrenMap.get(node.parent_id) || [];
      children.push(node);
      childrenMap.set(node.parent_id, children);
    }
  });

  // 计算每个节点的高度（包含所有子树）
  const calculateSubtreeHeight = (nodeId: string): number => {
    const children = childrenMap.get(nodeId) || [];
    if (children.length === 0) return NODE_HEIGHT;

    const childrenTotalHeight = children.reduce(
      (sum, child) => sum + calculateSubtreeHeight(child.id),
      0
    );
    const gaps = Math.max(0, children.length - 1) * VERTICAL_GAP;
    return Math.max(NODE_HEIGHT, childrenTotalHeight + gaps);
  };

  // 递归布局函数
  const layoutNode = (nodeId: string, x: number, y: number) => {
    positions.set(nodeId, { x, y });

    const children = childrenMap.get(nodeId) || [];
    if (children.length === 0) return;

    // 计算子树总高度
    const subtreeHeight = calculateSubtreeHeight(nodeId);

    // 从当前节点的中心位置开始垂直分布子节点
    let currentY = y - subtreeHeight / 2 + NODE_HEIGHT / 2;

    children.forEach(child => {
      const childSubtreeHeight = calculateSubtreeHeight(child.id);
      const childY = currentY + childSubtreeHeight / 2 - NODE_HEIGHT / 2;

      layoutNode(child.id, x + NODE_WIDTH + HORIZONTAL_GAP, childY);

      currentY += childSubtreeHeight + VERTICAL_GAP;
    });
  };

  // 布局所有根节点（垂直排列）
  let currentRootY = ROOT_Y;
  rootNodes.forEach((rootNode) => {
    const subtreeHeight = calculateSubtreeHeight(rootNode.id);
    layoutNode(rootNode.id, ROOT_X, currentRootY);
    currentRootY += subtreeHeight + VERTICAL_GAP * 2; // 根节点之间的间隔更大
  });

  return positions;
}
