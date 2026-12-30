/// <reference lib="webworker" />
/** Draws the loading circle away from the page, which stands still while it builds a place. */
import type { CircleOrder } from './messages';
import { runCircle } from './run';

const scope = self as unknown as DedicatedWorkerGlobalScope;
let tell: ReturnType<typeof runCircle> | null = null;

/** A worker does not know the fonts of the page. Until this one is here the figures use the system font. */
function useFont(url: string): void {
  if (typeof FontFace !== 'function' || !scope.fonts) return;
  const face = new FontFace('Inter', `url("${url}")`, { weight: '200' });
  scope.fonts.add(face);
  face.load().catch(() => {});
}

scope.onmessage = ({ data }: MessageEvent<CircleOrder>) => {
  if (data.type !== 'start') {
    tell?.(data);
    return;
  }
  tell?.({ type: 'stop' });
  if (data.font) useFont(data.font);
  data.canvas.width = data.width;
  data.canvas.height = data.height;
  // Painted by the processor: the graphics card is busy with the shaders of the place.
  const ctx = data.canvas.getContext('2d', { willReadFrequently: true });
  if (ctx) tell = runCircle(ctx, data.look, data.steps, (news) => scope.postMessage(news));
};
