// Redux Store 类型扩展

import { ChatState } from '@/store/chatSlice';

declare module '@/ui_system/modules/store_module/store' {
  interface RootStateExtension {
    chat: ChatState;
  }
}
