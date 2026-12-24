import { expect, test } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import { createLootLabels } from '../../../src/game/hudSync/loot';
import type { WorldObservation } from '../../../src/sim/observations';
import { currencyReach } from '../../../src/sim/systems';
import { refSim } from '../sim/helpers';

const drops = [
  { id: 1, drop: { what: 'scrip', amount: 5, age: 60, tier: 0, item: null }, position: { x: 2.7, z: 0 } },
];
const near = (detection: number) => {
  const feed = createLootLabels(() => ({ x: 0, y: 0, ok: true }), { drop: () => {} });
  const sim = refSim();
  sim.p.stats.detection = detection;
  const world = { drops } as unknown as WorldObservation;
  feed.read(world, {} as CameraRig, { x: 0, z: 0 }, { w: 100, h: 100 }, currencyReach(sim));
  return feed.nearbyScrip;
};

test('the Scrip prompt reaches as far as the pickup, 0.1 m more per point of detection', () => {
  expect(near(0)).toBe(0);
  expect(near(3)).toBe(5);
});
