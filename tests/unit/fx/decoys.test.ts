import { expect, test, vi } from 'vitest';
import { drawDecoys } from '../../../src/game/view/fx/decoys';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import { SpriteBatch } from '../../../src/game/view/fx/sprites';
import { createSim, destroySim } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import { Decoy, Position } from '../../../src/sim/world/traits';

// Scenario: Signs of the decoy
test('each ailment of a decoy adds a sign of its own shape over its head, so colour is not needed', () => {
  const sim = createSim({ seed: 7 });
  const batch = new SpriteBatch(64, true, 'decoy');
  const drawn = (ailments: number) => {
    const entity = sim.world.spawn(Decoy({ steps: 300, ailments }), Position({ x: 7, z: 9 }));
    const sprite = vi.spyOn(batch, 'billboard');
    batch.begin();
    drawDecoys(observeWorld(sim).decoys, new CameraBasis(), batch);
    const places = sprite.mock.calls.map((call) =>
      call
        .slice(1, 5)
        .map((n) => Number(n).toFixed(2))
        .join(),
    );
    // An additive sprite without brightness draws nothing.
    expect(sprite.mock.calls.every((call) => call[12] > 0)).toBe(true);
    sprite.mockRestore();
    entity.destroy();
    return places;
  };
  const plain = drawn(0);
  const signs = [1, 2, 4, 8].map((bit) => drawn(bit).slice(plain.length));
  for (const sign of signs) expect(sign.length).toBeGreaterThanOrEqual(3);
  // Places and sizes only.
  expect(new Set(signs.map((sign) => [...sign].sort().join('|'))).size).toBe(4);
  expect(drawn(15)).toHaveLength(plain.length + signs.flat().length);
  batch.dispose();
  destroySim(sim);
});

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
