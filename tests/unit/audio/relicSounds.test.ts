import { expect, test } from 'vitest';
import { RELIC_EVENT_SOUNDS } from '../../../src/engine/audio/relicSounds';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import type { EffectId } from '../../../src/sim/items/types';

const sound = (effect: EffectId) => resolveSound({ type: 'relic', effect, x: 0, z: 0, radius: 1 });

test('each of the four trade-off relics has a sound of its own; the others share one', () => {
  const four = (['dead_channel', 'borrowed_skin', 'negative_space', 'fault_memory'] as const).map(sound);
  expect(new Set(four).size).toBe(4);
  expect(Object.keys(RELIC_EVENT_SOUNDS)).toHaveLength(4);
  for (const name of four) expect(SOUNDS[name ?? '']).toBeDefined();
  expect(sound('blot_treads')).toBe('relic_effect');
  expect(sound('return_angle')).toBe('relic_effect');
});
