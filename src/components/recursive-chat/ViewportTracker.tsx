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
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    // 如果没有选中节点,或者选中的节点没变,跳过
    if (!selectedNodeId || selectedNodeId === lastNodeIdRef.current) return;

    lastNodeIdRef.current = selectedNodeId;

    // 取消之前的动画
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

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

    // 计算移动距离
    const currentWorldX = (viewportWidth / 2 - viewportX) / zoom;
    const currentWorldY = (viewportHeight / 2 - viewportY) / zoom;
    const distance = Math.sqrt(
      Math.pow(targetWorldX - currentWorldX, 2) +
      Math.pow(targetWorldY - currentWorldY, 2)
    );

    // 根据距离动态调整动画时长 (最短200ms,最长800ms)
    const duration = Math.min(800, Math.max(200, distance * 0.5));

    // 使用平滑动画移动镜头
    const startTime = performance.now();
    const startWorldX = currentWorldX;
    const startWorldY = currentWorldY;

    // easeOutCubic 缓动函数
    const easeOutCubic = (t: number): number => {
      return 1 - Math.pow(1 - t, 3);
    };

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easedProgress = easeOutCubic(progress);

      const currentX = startWorldX + (targetWorldX - startWorldX) * easedProgress;
      const currentY = startWorldY + (targetWorldY - startWorldY) * easedProgress;

      setCenter(currentX, currentY, {
        zoom: viewport.zoom,
        duration: 0  // 手动控制动画,不使用内置duration
      });

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        animationFrameRef.current = null;
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    // 清理函数
    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [selectedNodeId, getNode, getViewport, setCenter]);

  return null;
}
