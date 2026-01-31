import { configureStore, Reducer } from '@reduxjs/toolkit';
import { getRootReducer, registerSliceReducer } from './rootReducer';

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

// RootState 由业务层通过 TS declaration merging 扩展（避免 ui_system 反向依赖业务 slice 类型）
export interface RootState {}

export type AppDispatch = ReturnType<typeof getStore>['dispatch'];
