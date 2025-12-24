import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface QuestionBankState {
  // 记录最后访问的题库相关页面路径
  lastVisitedPath: string | null;
  // 存储每个路径的滚动位置
  scrollPositions: Record<string, number>;
}

const initialState: QuestionBankState = {
  lastVisitedPath: null,
  scrollPositions: {},
};

const questionBankSlice = createSlice({
  name: 'questionBank',
  initialState,
  reducers: {
    setLastVisitedPath(state, action: PayloadAction<string>) {
      state.lastVisitedPath = action.payload;
    },

    saveScrollPosition(state, action: PayloadAction<{ path: string; position: number }>) {
      const { path, position } = action.payload;
      state.scrollPositions[path] = position;
    },

    clearScrollPosition(state, action: PayloadAction<string>) {
      const path = action.payload;
      delete state.scrollPositions[path];
    },
  },
});

export const {
  setLastVisitedPath,
  saveScrollPosition,
  clearScrollPosition,
} = questionBankSlice.actions;

export default questionBankSlice.reducer;
