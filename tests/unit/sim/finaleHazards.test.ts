import { expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { enterFinale } from '../../../src/sim/systems/finaleRuntime';
import { getWorldFloorHazardsState, resolveLevelTilesetId } from '../../../src/sim/systems/floorHazardState';
import { stepFloorHazards } from '../../../src/sim/systems/worldFloorHazards';
import { noActions } from '../../../src/sim/world/actions';
import { runState } from './helpers';

test.each([1, 7, 11, 23, 42])('the final arena has no floor hazards, seed %i', (seed) => {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  runState(sim);
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
  expect(runState(sim).scene).toBe('stacks');
  stepFloorHazards(sim);
  expect(getWorldFloorHazardsState(sim)).toBeNull();
  destroySim(sim);
});

test('a generated floor with the same tileset keeps its hazards', () => {
  const sim = createSim({ seed: 7, scene: 'stacks' });
  step(sim, noActions());
  expect(resolveLevelTilesetId('stacks', sim.level)).toBe('wet_room_finale');
  expect(getWorldFloorHazardsState(sim)?.pressureVents.length).toBeGreaterThan(0);
  destroySim(sim);
});
