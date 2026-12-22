import { expect, test, vi } from 'vitest';
import { createOwnerLoop } from '../../src/engine/audio/ownerLoop';
import { wavLoop } from './wavLoop';

const RATE = 8000;

test('an owner loop fades in, survives a second slot change during the fade, and repeats', async () => {
  const ctx = new OfflineAudioContext(1, 8 * RATE, RATE);
  const files = new Set(['menu.mp3', 'credits.mp3']);
  const loop = createOwnerLoop(ctx.destination, files, async () => new Response(wavLoop()));
  await loop.select('menu', 1);
  const stops = [ctx.suspend(5), ctx.suspend(5.5)];
  const rendered = ctx.startRendering();
  await stops[0];
  await loop.select('credits', 1);
  await ctx.resume();
  await stops[1];
  await loop.select(null, 1);
  await ctx.resume();
  const samples = (await rendered).getChannelData(0);
  const at = (s: number) => samples[Math.round(s * RATE)] ?? Number.NaN;
  // One second of sound is still heard after four: it loops.
  expect(at(4)).toBeCloseTo(1, 1);
  // The crossfade keeps the level: one goes down as the other comes up.
  expect(at(5.4)).toBeCloseTo(1, 1);
  // Interrupted at 0.5 s of 1.1 s, the second loop falls from where it was, without a jump.
  expect(at(5.6)).toBeLessThan(0.5);
  expect(at(5.6)).toBeGreaterThan(0.2);
  expect(at(6)).toBeCloseTo(0, 2);
  loop.dispose();
});

test('a slot change while a file still loads never starts the old file', async () => {
  const ctx = new OfflineAudioContext(1, RATE, RATE);
  const sources = vi.spyOn(ctx, 'createBufferSource');
  let release = (_: Response) => {};
  const load = vi.fn((file: string) =>
    file === 'menu.mp3'
      ? new Promise<Response>((resolve) => {
          release = resolve;
        })
      : Promise.resolve(new Response(wavLoop())),
  );
  const loop = createOwnerLoop(ctx.destination, new Set(['menu.mp3', 'hub_1.mp3']), load);
  const old = loop.select('menu', 1);
  await loop.select('hub_1', 1);
  release(new Response(wavLoop()));
  await old;
  expect(sources).toHaveBeenCalledTimes(1);
  loop.dispose();
});
