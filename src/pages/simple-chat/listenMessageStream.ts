import { Events, listen } from '@/ui_system/services/tauri';
import type { UnlistenFn } from '@/ui_system/services/tauri';

interface ListenMessageStreamParams {
  onChunk: (chunk: string) => void;
  onComplete: () => void | Promise<void>;
  onError: (error: string) => void | Promise<void>;
}

export async function listenMessageStream({
  onChunk,
  onComplete,
  onError,
}: ListenMessageStreamParams): Promise<UnlistenFn> {
  let unlistenChunk: UnlistenFn | null = null;
  let unlistenComplete: UnlistenFn | null = null;
  let unlistenError: UnlistenFn | null = null;

  const dispose = () => {
    unlistenChunk?.();
    unlistenComplete?.();
    unlistenError?.();
  };

  unlistenChunk = await listen<string>(Events.messageChunk, (chunk) => {
    onChunk(chunk);
  });

  unlistenComplete = await listen(Events.messageComplete, async () => {
    dispose();
    await onComplete();
  });

  unlistenError = await listen<string>(Events.messageError, async (error) => {
    dispose();
    await onError(error);
  });

  return dispose;
}

