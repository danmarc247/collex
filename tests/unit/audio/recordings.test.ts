import { statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { COMBAT_SAMPLES } from '../../../src/engine/audio/samples/combat.data';
import { SAMPLES, sampleFiles } from '../../../src/engine/audio/samples/manifest';

import { recordingFor } from '../../../src/engine/audio/sounds/routing';

// Scenario: Size of the recordings
test('size of the recordings per sector includes the shared group', () => {
  expect(Object.keys(COMBAT_SAMPLES).length).toBeGreaterThanOrEqual(20);
  for (const sector of [1, 2, 3, 4, 5] as const) {
    let total = 0;
    for (const path of [...sampleFiles('core'), ...sampleFiles(`sector-${sector}`)]) {
      const { size } = statSync(`public/${path}`);
      expect(size).toBeLessThanOrEqual(60000);
      total += size;
    }
    expect(total).toBeLessThanOrEqual(1500000);
  }
});
test('all three surfaces distinguish critical and heavy impacts from light impacts', () => {
  for (const surface of ['armour', 'flesh', 'shield'] as const) {
    for (const weight of ['light', 'heavy', 'crit']) {
      const name = recordingFor(
        {
          type: 'hit',
          surface,
          target: 1,
          x: 0,
          z: 0,
          amount: weight === 'heavy' ? 50 : 5,
          crit: weight === 'crit',
          killed: false,
          player: false,
        },
        weight === 'crit' ? 'hit_crit' : 'hit',
      );
      expect(name).toBe(`hit_${surface}_${weight}`);
      expect(SAMPLES[name]?.variants).toBeGreaterThanOrEqual(4);
    }
  }
});
test('the two prop tools have separate swings and share the baton contact crack', () => {
  for (const toolBase of ['rigged_megaphone', 'leaky_floodlight']) {
    const key = recordingFor(
      { type: 'swing', toolBase, entity: 1, weapon: 'proptool', angle: 0, arc: 1, range: 1, x: 0, z: 0 },
      'swing_proptool',
    );
    expect(key).toBe(`swing_${toolBase.split('_')[1]}`);
    expect(SAMPLES[key]?.variants).toBe(4);
  }
  expect(SAMPLES.hit_shock?.variants).toBe(4);
});
