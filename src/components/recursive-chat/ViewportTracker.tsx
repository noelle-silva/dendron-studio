import { useEffect, useRef } from 'react';
import { useReactFlow } from 'reactflow';

interface ViewportTrackerProps {
  selectedNodeId: string | null;
}

/**
 * 视角追踪组件:将选中节点始终移动到镜头中心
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

    // 延迟执行以确保节点已被 ReactFlow 渲染
    const timeoutId = setTimeout(() => {
      const node = getNode(selectedNodeId);
      if (!node) return;

      // 获取当前视口信息
      const viewport = getViewport();
      const currentZoom = viewport.zoom;

      // 从节点数据中读取目标缩放，如果没有则使用当前缩放
      const targetZoom = (node.data?.node?.targetZoom as number | undefined) ?? currentZoom;

      // 计算节点中心的世界坐标
      const nodeWidth = node.style?.width ? Number(node.style.width) : node.width || 400;
      const nodeHeight = node.style?.height ? Number(node.style.height) : node.height || 120;
      const targetWorldX = node.position.x + nodeWidth / 2;
      const targetWorldY = node.position.y + nodeHeight / 2;

      // 获取当前视口中心的世界坐标
      const flowElement = document.querySelector('.react-flow__viewport')?.parentElement;
      if (!flowElement) return;
      const viewportWidth = flowElement.clientWidth;
      const viewportHeight = flowElement.clientHeight;

      const currentWorldX = (viewportWidth / 2 - viewport.x) / currentZoom;
      const currentWorldY = (viewportHeight / 2 - viewport.y) / currentZoom;

      // 计算移动距离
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
      const startZoom = currentZoom;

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
        const currentAnimZoom = startZoom + (targetZoom - startZoom) * easedProgress;

        setCenter(currentX, currentY, {
          zoom: currentAnimZoom,
          duration: 0  // 手动控制动画,不使用内置duration
        });

        if (progress < 1) {
          animationFrameRef.current = requestAnimationFrame(animate);
        } else {
          animationFrameRef.current = null;
        }
      };

      animationFrameRef.current = requestAnimationFrame(animate);
    }, 50);

    // 清理函数
    return () => {
      clearTimeout(timeoutId);
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [selectedNodeId, getNode, getViewport, setCenter]);

  return null;
}
