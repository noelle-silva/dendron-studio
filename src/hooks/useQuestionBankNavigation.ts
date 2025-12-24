import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '@/ui_system/modules/store_module/store';
import { setLastVisitedPath, saveScrollPosition } from '@/store/questionBankSlice';

/**
 * 自定义 hook 用于题库相关页面
 * 自动记录访问路径和保存/恢复滚动位置
 */
export function useQuestionBankNavigation() {
  const location = useLocation();
  const dispatch = useDispatch();
  const scrollPosition = useSelector(
    (state: RootState) => state.questionBank.scrollPositions[location.pathname] || 0
  );
  const hasRestoredScroll = useRef(false);

  // 记录当前访问路径
  useEffect(() => {
    if (
      location.pathname.startsWith('/question-banks') ||
      location.pathname.startsWith('/questions/')
    ) {
      dispatch(setLastVisitedPath(location.pathname));
    }
  }, [location.pathname, dispatch]);

  // 恢复滚动位置
  useEffect(() => {
    if (!hasRestoredScroll.current && scrollPosition > 0) {
      // 延迟恢复,确保内容已渲染
      const timer = setTimeout(() => {
        window.scrollTo(0, scrollPosition);
        hasRestoredScroll.current = true;
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [scrollPosition]);

  // 保存滚动位置
  useEffect(() => {
    const handleScroll = () => {
      const position = window.scrollY;
      dispatch(saveScrollPosition({ path: location.pathname, position }));
    };

    // 使用节流避免频繁保存
    let timeoutId: number | null = null;
    const throttledScroll = () => {
      if (timeoutId === null) {
        timeoutId = window.setTimeout(() => {
          handleScroll();
          timeoutId = null;
        }, 200);
      }
    };

    window.addEventListener('scroll', throttledScroll);

    // 在组件卸载时保存最后的滚动位置
    return () => {
      window.removeEventListener('scroll', throttledScroll);
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      handleScroll();
    };
  }, [location.pathname, dispatch]);

  // 重置滚动标志
  useEffect(() => {
    hasRestoredScroll.current = false;
  }, [location.pathname]);
}
