import { registerSlice } from '@/ui_system/modules/store_module';
import chatReducer from '@/store/chatSlice';
import recursiveChatReducer from '@/store/recursiveChatSlice';
import keyboardShortcutsReducer from '@/store/keyboardShortcutsSlice';
import questionBankReducer from '@/store/questionBankSlice';

export function registerAppSlices(): void {
  registerSlice('chat', { reducer: chatReducer });
  registerSlice('recursiveChat', { reducer: recursiveChatReducer });
  registerSlice('keyboardShortcuts', { reducer: keyboardShortcutsReducer });
  registerSlice('questionBank', { reducer: questionBankReducer });
}

