import { expect, test } from 'vitest';
import { getSectorModule } from '../../../src/sim/content';
import { deployZoneFromGate, isOutpostOpen, travel } from '../../../src/sim/systems/flow';
import { gateZones } from '../../../src/sim/systems/gateZones';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { makeSim, runState } from '../sim/helpers';

test.each(ROUTE)('Uniform sector travel at $name', ({ sector, depth, zones }) => {
  const checkpoint = { zoneId: zones[0].id, floor: 2 };
  const save = saveAt(depth);
  save.resume = checkpoint;
  const sim = makeSim({ scene: 'hub', save });
  const lifecycle = getSectorModule(sector)?.travel;
  expect(lifecycle).toBeDefined();
  expect(gateZones(sim, depth).map((z) => z.id)).toEqual(zones.map((z) => z.id));
  expect(isOutpostOpen(sim, depth + 1)).toBe(false);
  expect(deployZoneFromGate(sim, zones[1].id)).toBe(false);
  expect(deployZoneFromGate(sim, zones[0].id)).toBe(true);
  expect(lifecycle?.active(sim)).toBe(true);
  expect(lifecycle?.playedFloor(sim)).toEqual(checkpoint);
  expect(lifecycle?.exit(sim)).toBe(false);
  expect(travel(sim, 'hub')).toBe(true);
  expect(runState(sim)).toMatchObject({ scene: 'hub', depth });
  expect(lifecycle?.active(sim)).toBe(false);
  expect(gateZones(sim, depth)[0]?.nextFloor).toBe(2);
  expect(deployZoneFromGate(sim, zones[0].id)).toBe(true);
  expect(sim.level.tilesetId).toBe(zones[0].id);
  expect(lifecycle?.playedFloor(sim)).toEqual(checkpoint);
});
