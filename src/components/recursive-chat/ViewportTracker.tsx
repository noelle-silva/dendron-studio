import { useEffect, useRef } from 'react';
import { useReactFlow } from 'reactflow';

interface ViewportTrackerProps {
  selectedNodeId: string | null;
}

/**
 * 视角追踪组件:选中节点时平滑移动镜头到节点位置
 */
export function ViewportTracker({ selectedNodeId }: ViewportTrackerProps) {
  const { setCenter, getViewport, getNode } = useReactFlow();
  const lastNodeIdRef = useRef<string | null>(null);

  useEffect(() => {
    // 如果没有选中节点,或者选中的节点没变,跳过
    if (!selectedNodeId || selectedNodeId === lastNodeIdRef.current) return;

    lastNodeIdRef.current = selectedNodeId;

    const node = getNode(selectedNodeId);
    if (!node) return;

    // 获取当前缩放级别
    const viewport = getViewport();

    // 计算节点中心点
    const nodeWidth = node.style?.width ? Number(node.style.width) : node.width || 400;
    const nodeHeight = node.style?.height ? Number(node.style.height) : node.height || 120;
    const targetX = node.position.x + nodeWidth / 2;
    const targetY = node.position.y + nodeHeight / 2;

    // 移动镜头到节点中心,保持当前缩放
    setCenter(targetX, targetY, {
      zoom: viewport.zoom,
      duration: 300
    });
  }, [selectedNodeId, getNode, getViewport, setCenter]);

  return null;
}
