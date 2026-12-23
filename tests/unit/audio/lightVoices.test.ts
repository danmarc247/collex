import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { AUDIO_TUNING as T } from '../../../src/engine/audio/layers';
import { NearestLights } from '../../../src/engine/audio/lightVoices';
import { lightIsHeard } from '../../../src/engine/audio/sounds';
import { FLICKERS, type LevelLight, LIGHT_KINDS } from '../../../src/shared/worldVocab';

const fixture = {
  y: 1,
  color: 0xffffff,
  intensity: 1,
  radius: 5,
  rot: 0,
  kind: 'tube',
  flicker: 'steady',
} as const;

test('nearest audible lights preserve level order for ties, drop stale choices and exclude the radius', () => {
  const selector = new NearestLights();
  const lights: LevelLight[] = Array.from({ length: 10 }, (_, i) => ({
    ...fixture,
    x: i % 2 ? 1 : -1,
    z: 0,
  }));
  lights.unshift({ ...fixture, x: 0, z: 0, kind: 'flood' }, { ...fixture, x: T.lightRadius, z: 0 });
  const first = selector.select(lights, 0, 0);
  expect(first).toEqual([2, 3, 4, 5, 6, 7]);
  expect(selector.select(lights.slice(0, 2), 0, 0)).toEqual([]);
  expect(selector.select(lights, 100, 100)).toBe(first);
  expect(first).toHaveLength(0);
});

test('bounded light selection matches a full stable distance sort as the listener moves', () => {
  const selector = new NearestLights();
  const coord = fc.integer({ min: -14, max: 14 });
  fc.assert(
    fc.property(
      fc.array(
        fc.record({
          x: coord,
          z: coord,
          kind: fc.constantFrom(...LIGHT_KINDS),
          flicker: fc.constantFrom(...FLICKERS),
        }),
        { minLength: 15, maxLength: 120 },
      ),
      coord,
      coord,
      (rows, x, z) => {
        const lights = rows.map((l) => ({ ...fixture, ...l }));
        const wanted = lights
          .map((l, i) => ({ i, d: Math.hypot(l.x - x, l.z - z), heard: lightIsHeard(l) }))
          .filter((l) => l.heard && l.d < T.lightRadius)
          .sort((a, b) => a.d - b.d || a.i - b.i)
          .slice(0, T.lightVoices)
          .map((l) => l.i);
        expect(selector.select(lights, x, z)).toEqual(wanted);
      },
    ),
    { numRuns: 500 },
  );
});
