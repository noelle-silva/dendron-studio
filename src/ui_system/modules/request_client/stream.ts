import { invoke, listen } from '@/ui_system/services/tauri';
import type { SendOptions } from './types';

export async function sendMessageStream(
  roleId: number,
  message: string,
  onChunk: (chunk: string) => void,
  onComplete?: () => void,
  _options?: SendOptions
): Promise<void> {
  // 监听流式响应事件
  const unlistenChunk = await listen<string>('message-chunk', (payload) => {
    onChunk(payload);
  });

  const unlistenComplete = await listen('message-complete', () => {
    unlistenChunk();
    unlistenComplete();
    unlistenError();
    onComplete?.();
  });

  const unlistenError = await listen<string>('message-error', (payload) => {
    unlistenChunk();
    unlistenComplete();
    unlistenError();
    console.error('Stream error:', payload);
  });

  try {
    await invoke('send_chat_message_stream', {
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
