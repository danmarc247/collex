import { expect, test, vi } from 'vitest';
import { createDialogueVoice } from '../../src/engine/audio/dialogueVoice';

test('a burst of glyphs makes one audible syllable and cancellation fades it within 5 ms', async () => {
  const ctx = new OfflineAudioContext(1, 11025, 22050);
  const fx = ctx.createGain();
  fx.connect(ctx.destination);
  const source = vi.spyOn(ctx, 'createBufferSource');
  const voice = createDialogueVoice(fx);
  for (const ch of 'Transmission') voice('K-04', ch);
  expect(source).toHaveBeenCalledTimes(1);
  const pause = ctx.suspend(0.035);
  const audio = ctx.startRendering();
  await pause;
  const silentAt = Math.ceil((ctx.currentTime + 0.005) * ctx.sampleRate);
  voice(null);
  await ctx.resume();
  const samples = (await audio).getChannelData(0);
  expect(Math.max(...samples.slice(0, 600))).toBeGreaterThan(0.01);
  expect(samples.slice(silentAt).every((v) => v === 0)).toBe(true);
});
