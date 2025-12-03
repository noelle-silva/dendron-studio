import type { RecursiveNode } from '@/store/recursiveChatSlice';

// 树形自动布局算法（类似思维导图）- 支持动态节点尺寸,同层级节点左对齐
export function calculateTreeLayout(nodes: Record<string, RecursiveNode>): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();

  // 配置
  const DEFAULT_NODE_HEIGHT = 120;
  const HORIZONTAL_GAP = 80;
  const VERTICAL_GAP = 40;
  const ROOT_X = 100;
  const ROOT_Y = 300;

  // 获取节点实际尺寸（宽度固定,高度使用测量值）
  const getNodeSize = (nodeId: string): { width: number; height: number } => {
    const node = nodes[nodeId];
    const width = 600;  // 统一宽度600px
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

  // 计算节点的层级深度
  const nodeDepthMap = new Map<string, number>();
  const calculateDepth = (nodeId: string, depth: number) => {
    nodeDepthMap.set(nodeId, depth);
    const children = childrenMap.get(nodeId) || [];
    children.forEach(child => calculateDepth(child.id, depth + 1));
  };
  rootNodes.forEach(root => calculateDepth(root.id, 0));

  // 计算每一层的X坐标(所有同层节点左对齐)
  const layerXPositions = new Map<number, number>();
  const maxDepth = Math.max(...Array.from(nodeDepthMap.values()));

  for (let depth = 0; depth <= maxDepth; depth++) {
    if (depth === 0) {
      layerXPositions.set(0, ROOT_X);
    } else {
      // 前一层的X + 前一层最大宽度 + 间隙
      const prevLayerX = layerXPositions.get(depth - 1) || ROOT_X;
      const prevLayerNodes = nodesList.filter(n => nodeDepthMap.get(n.id) === depth - 1);
      const maxWidthInPrevLayer = Math.max(
        ...prevLayerNodes.map(n => getNodeSize(n.id).width),
        600 // 默认最大宽度
      );
      layerXPositions.set(depth, prevLayerX + maxWidthInPrevLayer + HORIZONTAL_GAP);
    }
  }

  // 计算每个节点的子树高度（包含所有子树的真实高度）
  // 使用缓存避免重复计算，将时间复杂度从 O(n²) 降至 O(n)
  const subtreeHeightCache = new Map<string, number>();

  const calculateSubtreeHeight = (nodeId: string): number => {
    // 检查缓存
    if (subtreeHeightCache.has(nodeId)) {
      return subtreeHeightCache.get(nodeId)!;
    }

    const children = childrenMap.get(nodeId) || [];
    const nodeSize = getNodeSize(nodeId);

    if (children.length === 0) {
      const height = nodeSize.height;
      subtreeHeightCache.set(nodeId, height);
      return height;
    }

    const childrenTotalHeight = children.reduce(
      (sum, child) => sum + calculateSubtreeHeight(child.id),
      0
    );
    const gaps = Math.max(0, children.length - 1) * VERTICAL_GAP;
    const height = Math.max(nodeSize.height, childrenTotalHeight + gaps);

    // 保存到缓存
    subtreeHeightCache.set(nodeId, height);
    return height;
  };

  // 递归布局函数(使用层级对齐的X坐标)
  const layoutNode = (nodeId: string, y: number) => {
    const depth = nodeDepthMap.get(nodeId) || 0;
    const x = layerXPositions.get(depth) || ROOT_X;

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

      layoutNode(child.id, childY);

      currentY += childSubtreeHeight + VERTICAL_GAP;
    });
  };

  // 布局所有根节点（垂直排列）
  let currentRootY = ROOT_Y;
  rootNodes.forEach((rootNode) => {
    const subtreeHeight = calculateSubtreeHeight(rootNode.id);
    layoutNode(rootNode.id, currentRootY);
    currentRootY += subtreeHeight + VERTICAL_GAP * 2; // 根节点之间的间隔更大
  });

  return positions;
}
