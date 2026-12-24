/** Skipping the tutorial from Zone 0 leads to the first outpost; the loading screen says its name. */
import { expect, test } from 'vitest';
import { createFlowIntents } from '../../../src/game/game/intents/flow';
import { placeLabel } from '../../../src/game/placeLabel';
import { createSim, destroySim } from '../../../src/sim/create';
import { deployPrologueZone0 } from '../../../src/sim/systems/flow';
import { Run } from '../../../src/sim/world/traits';

type Deps = Parameters<typeof createFlowIntents>[0];

test('the loading screen names the place the player arrives at', () => {
  const sim = createSim({ seed: 7 });
  deployPrologueZone0(sim);
  const labels: string[] = [];
  const levels = {
    built: true,
    travel: async (label: string, work?: () => void) => {
      labels.push(label);
      work?.();
    },
  };
  const intents = createFlowIntents({ sim, levels: () => levels } as unknown as Deps);

  intents.skipPrologue();

  const run = sim.world.get(Run);
  expect(run?.scene).toBe('hub');
  expect(labels).toEqual([placeLabel('hub', run?.depth ?? -1, sim.level.zoneId)]);
  expect(labels).toEqual(['OUTPOST-04 // PROJECTION SANCTUARY']);
  destroySim(sim);
});
