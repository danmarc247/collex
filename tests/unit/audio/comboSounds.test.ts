import { expect, test } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { COMBO_DETONATION_IDS } from '../../../src/sim/systems/ailmentCombos';

const event = (combo: (typeof COMBO_DETONATION_IDS)[number]) =>
  ({
    type: 'ailmentCombo',
    combo,
    label: '',
    entity: 1,
    trigger: 'burn',
    consumed: [],
    x: 0,
    z: 0,
    radius: 3,
    damage: 1,
    affectedEntities: [],
    cooldownSteps: 0,
  }) as const;

test('each combo has a sound of its own, shorter than 1 s and limited in a crowd', () => {
  const names = COMBO_DETONATION_IDS.map((id) => resolveSound(event(id)));
  expect(new Set(names).size).toBe(COMBO_DETONATION_IDS.length);
  for (const name of names) {
    const def = SOUNDS[name ?? ''];
    if (!def) throw new Error(`no sound ${name}`);
    for (const layer of def.layers) {
      const length =
        'noise' in layer
          ? layer.noise.dur
          : (layer.zzfx.attack ?? 0) + (layer.zzfx.sustain ?? 0) + (layer.zzfx.release ?? 0);
      expect((layer.at ?? 0) + length, name).toBeLessThan(1);
    }
    expect(def.maxPerFrame, name).toBeLessThanOrEqual(2);
    expect(def.minGapTicks, name).toBeGreaterThan(0);
  }
});

test('the ticks of a slag cloud are silent', () => {
  const tick = { cloudEntity: 1, x: 0, z: 0, radius: 3.5, damage: 6, affectedEntities: [] };
  expect(resolveSound({ type: 'slagCloudTick', ...tick })).toBeUndefined();
});
