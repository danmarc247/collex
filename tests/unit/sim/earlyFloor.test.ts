import { expect, test } from 'vitest';
import { earlyFloor } from '../../../src/sim/systems';
import { deploySector1Zone } from '../../../src/sim/systems/flow';
import { deriveFloorSeed } from '../../../src/sim/systems/sectorFloorDescent';
import { openRunSeed } from '../../../src/sim/systems/zoneRuns';
import { makeSim, must } from './helpers';

test('forecasting the first floor opens no run and matches the actual deployment and descent', () => {
  const sim = makeSim({ seed: 77, scene: 'hub' });
  const zone = 'corroded_noir';
  const first = earlyFloor(sim, zone);
  expect(openRunSeed(sim, zone)).toBeNull();
  const arrived = deploySector1Zone(sim, zone);
  expect(arrived.ok).toBe(true);
  expect(first).toEqual({ zone, floor: 1, seed: arrived.floorSeed });
  expect(earlyFloor(sim, zone)).toEqual({
    zone,
    floor: 2,
    seed: deriveFloorSeed(must(arrived.descent).zoneSeed, 2),
  });
});

test('the last floor and unrelated places do not ask for a further floor', () => {
  const sim = makeSim({ seed: 77, scene: 'hub' });
  expect(earlyFloor(sim, 'hub_foundry')).toBeNull();
  expect(deploySector1Zone(sim, 'corroded_noir', { floorIndex: 3 }).ok).toBe(true);
  expect(earlyFloor(sim, 'corroded_noir')).toBeNull();
});
