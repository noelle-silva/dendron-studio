import { useEffect, useRef } from 'react';
import { useReactFlow } from 'reactflow';

interface ViewportTrackerProps {
  selectedNodeId: string | null;
}

/**
 * 视角追踪组件:当选中节点超出死区时,移动镜头将节点拉回到视野边界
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

    // 获取当前视口信息
    const viewport = getViewport();
    const { x: viewportX, y: viewportY, zoom } = viewport;

    // 获取视口尺寸
    const flowElement = document.querySelector('.react-flow__viewport')?.parentElement;
    if (!flowElement) return;
    const viewportWidth = flowElement.clientWidth;
    const viewportHeight = flowElement.clientHeight;

    // 定义死区:视口中心90%区域
    const deadzoneWidthPercent = 0.9;
    const deadzoneHeightPercent = 0.9;
    const deadzoneLeft = viewportWidth * (0.5 - deadzoneWidthPercent / 2);
    const deadzoneRight = viewportWidth * (0.5 + deadzoneWidthPercent / 2);
    const deadzoneTop = viewportHeight * (0.5 - deadzoneHeightPercent / 2);
    const deadzoneBottom = viewportHeight * (0.5 + deadzoneHeightPercent / 2);

    // 计算节点在视口中的位置
    const nodeWidth = node.style?.width ? Number(node.style.width) : node.width || 400;
    const nodeHeight = node.style?.height ? Number(node.style.height) : node.height || 120;
    const nodeCenterX = (node.position.x + nodeWidth / 2) * zoom + viewportX;
    const nodeCenterY = (node.position.y + nodeHeight / 2) * zoom + viewportY;

    // 检查是否在死区内
    const isInDeadzone =
      nodeCenterX >= deadzoneLeft &&
      nodeCenterX <= deadzoneRight &&
      nodeCenterY >= deadzoneTop &&
      nodeCenterY <= deadzoneBottom;

    // 如果在死区内,不移动
    if (isInDeadzone) return;

    // 计算目标位置:将节点拉到死区边界
    let targetViewportX = nodeCenterX;
    let targetViewportY = nodeCenterY;

    // X轴调整
    if (nodeCenterX < deadzoneLeft) {
      targetViewportX = deadzoneLeft;
    } else if (nodeCenterX > deadzoneRight) {
      targetViewportX = deadzoneRight;
    }

    // Y轴调整
    if (nodeCenterY < deadzoneTop) {
      targetViewportY = deadzoneTop;
    } else if (nodeCenterY > deadzoneBottom) {
      targetViewportY = deadzoneBottom;
    }

    // 将视口坐标转换回世界坐标
    const targetWorldX = (targetViewportX - viewportX) / zoom;
    const targetWorldY = (targetViewportY - viewportY) / zoom;

    // 瞬移镜头,保持当前缩放
    setCenter(targetWorldX, targetWorldY, {
      zoom: viewport.zoom,
      duration: 0  // 瞬移,无动画
    });
  }, [selectedNodeId, getNode, getViewport, setCenter]);

  return null;
}
