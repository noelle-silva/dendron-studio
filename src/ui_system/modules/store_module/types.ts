import type { Reducer } from '@reduxjs/toolkit';

export interface SliceRegistry {
  [key: string]: Reducer;
}
