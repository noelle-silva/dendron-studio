import { invoke, listen, Commands, Events } from '@/ui_system/services/tauri';
import type { SendOptions } from './types';

export async function sendMessageStream(
  roleId: number,
  message: string,
  onChunk: (chunk: string) => void,
  onComplete?: () => void,
  _options?: SendOptions
): Promise<void> {
  // 监听流式响应事件
  const unlistenChunk = await listen<string>(Events.messageChunk, (payload) => {
    onChunk(payload);
  });

  const unlistenComplete = await listen(Events.messageComplete, () => {
    unlistenChunk();
    unlistenComplete();
    unlistenError();
    onComplete?.();
  });

  const unlistenError = await listen<string>(Events.messageError, (payload) => {
    unlistenChunk();
    unlistenComplete();
    unlistenError();
    console.error('Stream error:', payload);
  });

  try {
    await invoke(Commands.sendChatMessageStream, {
      roleId,
      userMessage: message,
    });
  } catch (error) {
    unlistenChunk();
    unlistenComplete();
    unlistenError();
    throw error;
  }
}
