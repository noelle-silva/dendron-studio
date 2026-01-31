// Redux Store 类型扩展
import type { ChatState } from '@/store/chatSlice';
import type { RecursiveChatState } from '@/store/recursiveChatSlice';
import type { KeyboardShortcutsState } from '@/store/keyboardShortcutsSlice';
import type { QuestionBankState } from '@/store/questionBankSlice';

declare module '@/ui_system/modules/store_module/store' {
  interface RootState {
    chat: ChatState;
    recursiveChat: RecursiveChatState;
    keyboardShortcuts: KeyboardShortcutsState;
    questionBank: QuestionBankState;
  }
}
