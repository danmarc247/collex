import { describe, expect, test } from 'vitest';
import { LAYERS } from '../../src/engine/audio/layers';
import type { Lfo } from '../../src/engine/audio/layerTypes';
import { createLfo } from '../../src/engine/audio/lfo';

const gates = LAYERS.flatMap((l) => {
  const amp = l.recipe.kind === 'grains' ? undefined : l.recipe.amp;
  return amp?.smooth ? [[l.id, amp] as const] : [];
});

/** Samples of the modulator, 100 per second. */
async function play(lfo: Lfo, seconds: number): Promise<number[]> {
  const rate = 8000;
  const ctx = new OfflineAudioContext(1, rate * seconds, rate);
  const { osc, out } = createLfo(ctx, lfo);
  out.connect(ctx.destination);
  osc.start();
  const data = (await ctx.startRendering()).getChannelData(0);
  return Array.from({ length: seconds * 100 }, (_, i) => data[i * (rate / 100)] as number);
}

describe('slow on/off layers', () => {
  test('there are some', () => expect(gates.length).toBeGreaterThanOrEqual(3));

  test.each(gates)('%s swings between off and on for minutes and never climbs', async (_id, lfo) => {
    expect(lfo.shape).toBe('square');
    const v = await play(lfo, 180);
    expect(Math.max(...v)).toBeLessThanOrEqual(1);
    expect(Math.min(...v)).toBeGreaterThanOrEqual(-1);
    const late = v.slice(-Math.ceil(100 / lfo.rate));
    expect(Math.max(...late)).toBeGreaterThan(0.95);
    expect(Math.min(...late)).toBeLessThan(-0.95);
  });

  test('the edge is soft: no jump of the gain within a hundredth of a second', async () => {
    const v = await play({ rate: 0.09, depth: 1, shape: 'square', smooth: 0.8 }, 30);
    expect(Math.max(...v.map((x, i) => Math.abs(x - (v[i - 1] ?? x))))).toBeLessThan(0.1);
  });
});
