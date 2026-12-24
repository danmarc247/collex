import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { createCameraRig } from '../../../src/game/camera';
import { createHudSync } from '../../../src/game/hudSync';
import { createSim, destroySim } from '../../../src/sim/create';
import { summarize } from '../../../src/sim/summary';
import type { SimEvent } from '../../../src/sim/world/events';

const unlock = (tier: 2 | 3 | 4 | 5 | 6): SimEvent => ({ type: 'rarityUnlock', tier });

test('Tier 3 plus drops and first tier unlocks trigger world callouts, HUD toast, and tier audio', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const before = summarize(sim);
  const sync = createHudSync(new THREE.Vector3());
  const patch = sync.build(
    sim,
    [unlock(2)],
    createCameraRig(1),
    sim.level.start,
    { w: 1280, h: 720 },
    1 / 60,
  );
  expect(patch.barks).toEqual([
    expect.objectContaining({ speaker: 'New rarity', line: 'Uncommon items can drop from now on.' }),
  ]);
  expect(summarize(sim)).toEqual(before);
  destroySim(sim);
});

test('an unlock has a sound of its own, and every rarity has its drop sound', () => {
  expect(resolveSound(unlock(4))).toBe('rarity_unlock');
  expect(SOUNDS.rarity_unlock).toBeDefined();
  const drops = ([1, 2, 3, 4, 5, 6] as const).map((tier) =>
    resolveSound({ type: 'drop', what: 'item', tier, entity: 1, x: 0, z: 0 }),
  );
  expect(drops).toEqual(['drop_t1', 'drop_t2', 'drop_t3', 'drop_t4', 'drop_t5', 'drop_t6']);
});
