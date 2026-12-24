import { expect, test } from 'vitest';
import { drawDecoys } from '../../../src/game/view/fx/decoys';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import { SpriteBatch } from '../../../src/game/view/fx/sprites';
import { createSim, destroySim } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import { Decoy, Position } from '../../../src/sim/world/traits';

test('a decoy occupies the sprite batch only while alive and stays at the dodge origin', () => {
  const sim = createSim({ seed: 7 });
  const { world } = sim;
  const entity = world.spawn(Decoy({ steps: 30 }), Position({ x: 7, z: 9 }));
  const batch = new SpriteBatch(32, true, 'decoy');
  const camera = new CameraBasis();
  drawDecoys(observeWorld(sim).decoys, camera, batch);
  expect(batch.count).toBeGreaterThan(1);
  expect(batch.mesh.instanceMatrix.array[12]).toBe(7);
  expect(batch.mesh.instanceMatrix.array[14]).toBe(9);
  expect(entity.get(Decoy)?.steps).toBe(30);
  entity.destroy();
  batch.begin();
  drawDecoys(observeWorld(sim).decoys, camera, batch);
  expect(batch.count).toBe(0);
  batch.dispose();
  destroySim(sim);
});
