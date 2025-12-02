// 快捷键处理 Hook

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '@/ui_system/modules/store_module';
import { buildKeyCombination } from '@/utils/keyboardUtils';

/**
 * 快捷键处理器类型
 */
export type KeyboardHandlers = Record<string, () => void>;

/**
 * 快捷键处理 Hook
 * @param handlers 快捷键操作对应的处理函数映射
 * @param enabled 是否启用快捷键(默认 true)
 */
export function useKeyboardShortcuts(handlers: KeyboardHandlers, enabled = true) {
  const shortcuts = useSelector((state: RootState) => state.keyboardShortcuts.shortcuts);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // 如果用户在输入框中,不处理快捷键
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      // 构建当前按下的快捷键组合
      const combination = buildKeyCombination(event);

      // 查找匹配的操作
      for (const [action, shortcut] of Object.entries(shortcuts)) {
        // 只有配置了快捷键才处理
        if (shortcut.key_combination && shortcut.key_combination === combination) {
          // 检查是否有对应的处理函数
          if (handlers[action]) {
            event.preventDefault();
            event.stopPropagation();
            handlers[action]();
            break;
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true); // 使用捕获阶段
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [shortcuts, handlers, enabled]);
}
