import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { earlyFloor } from '../../../src/sim/systems/earlyFloor';
import {
  deployPrologueZone0,
  dropResume,
  extractSector1Zone,
  getLateFloorDescent,
  getSector1FloorDescent,
  getSector2FloorDescent,
  getSector3FloorDescent,
  offeredResume,
  respawn,
  resumeFloor,
} from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { playerDies } from '../../../src/sim/systems/playerDeath';
import { breakProp } from '../../../src/sim/systems/props';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { openRunSeed } from '../../../src/sim/systems/zoneRuns';
import { noActions } from '../../../src/sim/world/actions';
import { Drop, Inventory, Position, PropEntity, Run } from '../../../src/sim/world/traits';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { clearZone, deployZone, descend, enemiesOf, killAll } from '../fixtures/campaignRun';

const ZONE = 'corroded_noir';
const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function start(save?: ExtendedSaveData): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  return sim;
}

/** Closing the game and opening it again: only the JSON of the save survives. */
function reopen(sim: SimInternal): SimInternal {
  const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
  if (!save) throw new Error('save refused');
  return start(save);
}

const drops = (sim: SimInternal) => [...sim.world.query(Drop)].length;
const containers = (sim: SimInternal) => [...sim.world.query(PropEntity)];
const owned = (sim: SimInternal) => {
  const r = sim.world.get(Run);
  let xp = r?.xp ?? 0;
  for (let l = 1; l < (r?.level ?? 1); l++) xp += xpForLevel(l);
  // The next item id is a counter, nothing the player owns: a discarded roll moves it too.
  return { xp, inventory: { ...structuredClone(sim.world.get(Inventory)), nextId: 0 } };
};
const floorOf = (sim: SimInternal) =>
  (
    getSector1FloorDescent(sim) ??
    getSector2FloorDescent(sim) ??
    getSector3FloorDescent(sim) ??
    getLateFloorDescent(sim)
  )?.currentFloor;

function toFloor(sim: SimInternal, floor: number): void {
  while ((floorOf(sim) ?? floor) < floor) {
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
}

describe('a floor pays once per Zone run', () => {
  test('Reload does not farm: 40 enemies killed again give no XP, currency or drops', () => {
    const sim = start();
    deployZone(sim, ZONE);
    expect(enemiesOf(sim).length).toBeGreaterThan(40);
    killAll(sim, enemiesOf(sim).slice(0, 40));
    expect(drops(sim)).toBeGreaterThan(0);

    const again = reopen(sim);
    expect(resumeFloor(again)).toBe(true);
    const before = owned(again);
    killAll(again, enemiesOf(again).slice(0, 40));
    expect(drops(again)).toBe(0);
    expect(owned(again)).toEqual(before);
  });

  test('Reload does not farm: a container pays once, the others still pay', () => {
    const sim = start();
    deployZone(sim, ZONE);
    for (const e of containers(sim)) breakProp(sim, e);
    expect(drops(sim)).toBeGreaterThan(0);
    const again = reopen(sim);
    resumeFloor(again);
    expect(containers(again).length).toBeGreaterThan(0);
    for (const e of containers(again)) breakProp(again, e);
    expect(drops(again)).toBe(0);
  });

  test('The rest still pays', () => {
    const sim = start();
    deployZone(sim, ZONE);
    killAll(sim, enemiesOf(sim).slice(0, 40));
    const again = reopen(sim);
    resumeFloor(again);
    const before = owned(again).xp;
    killAll(again, enemiesOf(again).slice(40));
    expect(owned(again).xp).toBeGreaterThan(before);
    expect(drops(again)).toBeGreaterThan(0);
  });

  test('Out and in again: same layout, and the enemies killed before give nothing', () => {
    const sim = start();
    deployZone(sim, ZONE);
    const layout = sim.level.seed;
    killAll(sim, enemiesOf(sim).slice(0, 10));
    extractSector1Zone(sim);
    // An ordinary sector finished in between must not change the floors of the open run.
    const r = sim.world.get(Run);
    if (r) sim.world.set(Run, { ...r, sectorsCleared: r.sectorsCleared + 1 });
    deployZone(sim, ZONE);
    expect(sim.level.seed).toBe(layout);
    const before = owned(sim).xp;
    killAll(sim, enemiesOf(sim).slice(0, 10));
    expect(owned(sim).xp).toBe(before);
    expect(drops(sim)).toBe(0);
  });

  test('Next run: Corroded Noir keeps its layout and everything pays', () => {
    const sim = start();
    deployZone(sim, ZONE);
    const layout = sim.level.seed;
    clearZone(sim, ZONE);
    extractSector1Zone(sim);
    const later = reopen(sim);
    expect(offeredResume(later)).toBeUndefined();
    deployZone(later, ZONE);
    expect(later.level.seed).toBe(layout);
    const before = owned(later).xp;
    killAll(later, enemiesOf(later).slice(0, 5));
    expect(owned(later).xp).toBeGreaterThan(before);
  });
});

describe.each([
  ['white_void', 3],
  ['splintered_web', 4],
] as const)('Sectors IV and V: %s', (zone, outpost) => {
  test('Reload does not farm, and the rest still pays', () => {
    const sim = start(saveAt(outpost));
    deployZone(sim, zone);
    killAll(sim, enemiesOf(sim).slice(0, 10));
    for (const e of containers(sim)) breakProp(sim, e);
    expect(drops(sim)).toBeGreaterThan(0);

    const again = reopen(sim);
    expect(resumeFloor(again)).toBe(true);
    const before = owned(again);
    killAll(again, enemiesOf(again).slice(0, 10));
    for (const e of containers(again)) breakProp(again, e);
    expect(drops(again)).toBe(0);
    expect(owned(again)).toEqual(before);
    killAll(again, enemiesOf(again).slice(0, 5));
    expect(owned(again).xp).toBeGreaterThan(before.xp);
  });

  test('Next run: a cleared Zone has a new seed and is not offered', () => {
    const sim = start(saveAt(outpost));
    deployZone(sim, zone);
    const layout = sim.level.seed;
    clearZone(sim, zone);
    const later = reopen(sim);
    expect(offeredResume(later)).toBeUndefined();
    deployZone(later, zone);
    expect(floorOf(later)).toBe(1);
    expect(later.level.seed).not.toBe(layout);
    const before = owned(later).xp;
    killAll(later, enemiesOf(later).slice(0, 5));
    expect(owned(later).xp).toBeGreaterThan(before);
  });
});

describe('resume the last floor', () => {
  test.each(ROUTE.map((stop) => [stop.zones[0].id, stop.depth] as const))(
    'Resume: %s goes on at the entrance of floor 3',
    (zone, outpost) => {
      const sim = start(saveAt(outpost));
      deployZone(sim, zone);
      toFloor(sim, 3);
      const enemies = enemiesOf(sim).length;
      const seed = sim.level.seed;
      killAll(sim, enemiesOf(sim).slice(0, 5));
      const before = owned(sim);

      const again = reopen(sim);
      expect(again.world.get(Run)?.scene).toBe('hub');
      expect(offeredResume(again)).toEqual({ zoneId: zone, floor: 3 });
      expect(resumeFloor(again)).toBe(true);
      expect(floorOf(again)).toBe(3);
      expect(again.level.seed).toBe(seed);
      expect(enemiesOf(again)).toHaveLength(enemies);
      expect(owned(again).xp).toBeCloseTo(before.xp, 6);
      expect(owned(again).inventory?.items).toEqual(before.inventory?.items);
      expect(owned(again).inventory?.equipped).toEqual(before.inventory?.equipped);
      expect(offeredResume(again)).toBeUndefined();
    },
  );

  test('the outpost choice keeps the floor for the gate', () => {
    const sim = start();
    deployZone(sim, ZONE);
    toFloor(sim, 2);
    const again = reopen(sim);
    dropResume(again);
    expect(toSave(again)).not.toHaveProperty('resume');
    const third = reopen(again);
    expect(offeredResume(third)).toBeUndefined();
    deployZone(third, ZONE);
    expect(floorOf(third)).toBe(2);
  });

  test('No resume after death, neither before nor after the respawn', () => {
    const sim = start();
    deployZone(sim, ZONE);
    toFloor(sim, 2);
    playerDies(sim);
    expect(offeredResume(reopen(sim))).toBeUndefined();
    respawn(sim);
    expect(offeredResume(reopen(sim))).toBeUndefined();
  });

  test('No resume from the outpost, and a damaged or unknown record does not cost the save', () => {
    const sim = start();
    expect(toSave(sim)).not.toHaveProperty('resume');
    const damaged = { ...toSave(sim), resume: { zoneId: ZONE, floor: 'x' }, zoneRuns: 4 };
    expect(parseSave(damaged)).toMatchObject({ v: 2 });
    const unknown = parseSave({ ...toSave(sim), resume: { zoneId: 'nowhere', floor: 2 } });
    expect(offeredResume(start(unknown ?? undefined))).toBeUndefined();
  });
});
test('Unfinished prologue reloads at the corridor entrance without a resume offer', () => {
  const sim = start();
  deployPrologueZone0(sim);
  const startPoint = sim.level.start;
  sim.player?.set(Position, { ...startPoint, x: startPoint.x + 3 });
  expect(sim.player?.get(Position)?.x).toBe(startPoint.x + 3);
  const again = reopen(sim);
  expect(again.prologue?.prologueCompleted).toBe(false);
  expect(again.level.zoneId).toBe(sim.level.zoneId);
  expect(again.player?.get(Position)).toMatchObject({ x: startPoint.x, z: startPoint.z });
  expect(offeredResume(again)).toBeUndefined();
  expect(resumeFloor(again)).toBe(false);
});

test.each(ROUTE.map((stop) => [stop.zones[0].id, stop.depth] as const))(
  'Retry a campaign floor in %s without dropping the checkpoint or resetting the injector',
  (zone, outpost) => {
    const sim = start(saveAt(outpost));
    deployZone(sim, zone);
    toFloor(sim, 2);
    const layout = sim.level.seed;
    playerDies(sim);
    expect(respawn(sim, true)).toBe(true);
    expect(floorOf(sim)).toBe(2);
    expect(sim.level.seed).toBe(layout);
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('missing inventory');
    inv.stimCooldown = 478;
    const saved = reopen(sim);
    expect(offeredResume(saved)).toEqual({ zoneId: zone, floor: 2 });
    expect(saved.world.get(Inventory)?.stimCooldown).toBe(478);
  },
);

test.each(ROUTE.slice(1).map((stop) => [stop.zones[0].id, stop.depth] as const))(
  'the worker forecast for %s matches deployment and descent without starting a run',
  (zone, outpost) => {
    const sim = start(saveAt(outpost));
    const first = earlyFloor(sim, zone);
    expect(openRunSeed(sim, zone)).toBeNull();
    deployZone(sim, zone);
    expect(first).toEqual({ zone, floor: 1, seed: sim.level.seed >>> 0 });
    const second = earlyFloor(sim, zone);
    toFloor(sim, 2);
    expect(second).toEqual({ zone, floor: 2, seed: sim.level.seed >>> 0 });
  },
);
