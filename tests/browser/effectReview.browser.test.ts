import { expect, test } from 'vitest';
import { EFFECT_SCENES, renderEffectReview, SEGMENT_SECONDS } from '../../src/engine/audio/effectReview';
import { resolveReview } from '../../src/game/contracts/reviews';

test('the effect review has an audible, named passage for each state', async () => {
  expect(resolveReview('?review=effect-states')?.issue).toBe('Collex-qkuh.7');
  expect(new Set(EFFECT_SCENES.map((s) => s.name)).size).toBe(EFFECT_SCENES.length);
  const buffer = await renderEffectReview();
  const length = buffer.sampleRate * SEGMENT_SECONDS;
  expect(buffer.length).toBe(length * EFFECT_SCENES.length);
  const samples = buffer.getChannelData(0);
  for (const [index, scene] of EFFECT_SCENES.entries()) {
    let peak = 0;
    for (const value of samples.subarray(index * length, (index + 1) * length))
      peak = Math.max(peak, Math.abs(value));
    expect(peak, scene.name).toBeGreaterThan(0.001);
    expect(peak, scene.name).toBeLessThan(1);
  }
});
