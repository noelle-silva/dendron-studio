import type { RecursiveNode } from '@/store/recursiveChatSlice';

// 树形自动布局算法（类似思维导图）- 支持动态节点尺寸
export function calculateTreeLayout(nodes: Record<string, RecursiveNode>): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();

  // 配置
  const FIXED_NODE_WIDTH = 400;  // 固定宽度,不使用measured_width
  const DEFAULT_NODE_HEIGHT = 120;
  const HORIZONTAL_GAP = 80;
  const VERTICAL_GAP = 40;
  const ROOT_X = 100;
  const ROOT_Y = 300;

  // 获取节点实际尺寸（宽度固定,高度使用测量值）
  const getNodeSize = (nodeId: string): { width: number; height: number } => {
    const node = nodes[nodeId];
    const width = node?.role === 'user' ? 400 : 600;  // user=400px, AI=600px
    return {
      width,
      height: node?.measured_height || DEFAULT_NODE_HEIGHT,
    };
  };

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

  // 计算每个节点的子树高度（包含所有子树的真实高度）
  const calculateSubtreeHeight = (nodeId: string): number => {
    const children = childrenMap.get(nodeId) || [];
    const nodeSize = getNodeSize(nodeId);

    if (children.length === 0) return nodeSize.height;

    const childrenTotalHeight = children.reduce(
      (sum, child) => sum + calculateSubtreeHeight(child.id),
      0
    );
    const gaps = Math.max(0, children.length - 1) * VERTICAL_GAP;
    return Math.max(nodeSize.height, childrenTotalHeight + gaps);
  };

  // 递归布局函数
  const layoutNode = (nodeId: string, x: number, y: number) => {
    positions.set(nodeId, { x, y });

    const children = childrenMap.get(nodeId) || [];
    if (children.length === 0) return;

    const nodeSize = getNodeSize(nodeId);

    // 计算子树总高度
    const subtreeHeight = calculateSubtreeHeight(nodeId);

    // 从当前节点的中心位置开始垂直分布子节点
    let currentY = y - subtreeHeight / 2 + nodeSize.height / 2;

    children.forEach(child => {
      const childSubtreeHeight = calculateSubtreeHeight(child.id);
      const childSize = getNodeSize(child.id);
      const childY = currentY + childSubtreeHeight / 2 - childSize.height / 2;

      layoutNode(child.id, x + nodeSize.width + HORIZONTAL_GAP, childY);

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
