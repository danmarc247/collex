/// <reference lib="webworker" />
/** Draws the loading circle away from the page, which stands still while it builds a place. */
import type { CircleOrder } from './messages';
import { runCircle } from './run';

const scope = self as unknown as DedicatedWorkerGlobalScope;
let tell: ReturnType<typeof runCircle> | null = null;

scope.onmessage = ({ data }: MessageEvent<CircleOrder>) => {
  if (data.type !== 'start') {
    tell?.(data);
    return;
  }
  tell?.({ type: 'stop' });
  data.canvas.width = data.width;
  data.canvas.height = data.height;
  // Painted by the processor: the graphics card is busy with the shaders of the place.
  const ctx = data.canvas.getContext('2d', { willReadFrequently: true });
  if (ctx) tell = runCircle(ctx, data.look, data.steps, (news) => scope.postMessage(news));
};
