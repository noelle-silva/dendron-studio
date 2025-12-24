import { configureStore, Reducer } from '@reduxjs/toolkit';
import { getRootReducer, registerSliceReducer } from './rootReducer';
import type { ChatState } from '@/store/chatSlice';
import type { RecursiveChatState } from '@/store/recursiveChatSlice';
import type { KeyboardShortcutsState } from '@/store/keyboardShortcutsSlice';
import type { QuestionBankState } from '@/store/questionBankSlice';

let store: ReturnType<typeof configureStore> | null = null;

export function createStore() {
  store = configureStore({
    reducer: getRootReducer(),
  });
  return store;
}

export function getStore() {
  if (!store) {
    store = createStore();
  }
  return store;
}

export function registerSlice(name: string, slice: { reducer: Reducer }): void {
  registerSliceReducer(name, slice.reducer);

  if (store) {
    store.replaceReducer(getRootReducer());
  }
}

// 手动定义 RootState 类型（包含所有注册的 slice）
export interface RootState {
  chat: ChatState;
  recursiveChat: RecursiveChatState;
  keyboardShortcuts: KeyboardShortcutsState;
  questionBank: QuestionBankState;
}

export type AppDispatch = ReturnType<typeof getStore>['dispatch'];
