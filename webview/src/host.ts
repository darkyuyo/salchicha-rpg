import type { GameEvent } from '../../src/engine/types';
import type { HostMessage, ViewMessage } from '../../src/shared/messages';

declare function acquireVsCodeApi(): { postMessage(message: ViewMessage): void };
const api = acquireVsCodeApi();

export const act = (event: GameEvent): void => api.postMessage({ type: 'action', event });

export function connect(listener: (message: HostMessage) => void): void {
  window.addEventListener('message', ({ data }: MessageEvent<HostMessage>) => {
    if (data?.type === 'update') listener(data);
  });
  api.postMessage({ type: 'ready' });
}
