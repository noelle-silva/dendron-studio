import { combineReducers, Reducer } from '@reduxjs/toolkit';
import type { SliceRegistry } from './types';

let sliceRegistry: SliceRegistry = {};

export function registerSliceReducer(name: string, reducer: Reducer): void {
  sliceRegistry[name] = reducer;
}

export function getRootReducer(): Reducer {
  return combineReducers(sliceRegistry);
}

export function getSliceRegistry(): SliceRegistry {
  return sliceRegistry;
}
