import { useCallback } from 'react';
import { invoke, Commands } from '@/ui_system/services/tauri';
import type { RecursiveConversation, RecursiveNode } from '@/store/recursiveChatSlice';
import type { KeyboardShortcut } from '@/store/keyboardShortcutsSlice';

export function useRecursiveChatPersistence() {
  const loadConversations = useCallback(async (): Promise<RecursiveConversation[]> => {
    return invoke<RecursiveConversation[]>(Commands.getAllRecursiveConversations);
  }, []);

  const loadKeyboardShortcuts = useCallback(async (): Promise<KeyboardShortcut[]> => {
    return invoke<KeyboardShortcut[]>(Commands.getAllKeyboardShortcuts);
  }, []);

  const loadNodes = useCallback(async (conversationId: number): Promise<RecursiveNode[]> => {
    return invoke<RecursiveNode[]>(Commands.getRecursiveNodes, { conversationId });
  }, []);

  const updateNodeExpandedInDb = useCallback(async (nodeId: string, expanded: boolean): Promise<void> => {
    await invoke(Commands.updateRecursiveNodeExpanded, { nodeId, expanded });
  }, []);

  const deleteConversation = useCallback(async (conversationId: number): Promise<void> => {
    await invoke(Commands.deleteRecursiveConversation, { conversationId });
  }, []);

  return {
    loadConversations,
    loadKeyboardShortcuts,
    loadNodes,
    updateNodeExpandedInDb,
    deleteConversation,
  };
}

