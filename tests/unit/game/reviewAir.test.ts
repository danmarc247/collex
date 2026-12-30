import { expect, test } from 'vitest';
import { spotBeforeFault } from '../../../src/game/game/reviewAir';
import { createSim } from '../../../src/sim/create';

test('the reviews of steam, sparks and discharges find open floor beside a fault', () => {
  for (const seed of [7, 8, 9])
    for (const scene of ['foundry', 'tenement', 'stacks'] as const)
      expect(spotBeforeFault(createSim({ seed, scene }), 'air-arcs'), `${scene} ${seed}`).toBeDefined();
});
