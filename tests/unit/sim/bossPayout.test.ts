/** Spec sector-clearance-boss, "Exit unlocked upon boss defeat": the payout is guaranteed (Collex-1mp0). */
import { expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { killEnemy } from '../../../src/sim/systems/combat';
import {
  deployLateZone,
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
  getLateFloorDescent,
  getSector1FloorDescent,
  getSector2FloorDescent,
  getSector3FloorDescent,
} from '../../../src/sim/systems/flow';
import { spawnDrops } from '../../../src/sim/systems/loot';
import { DEFAULT_BOSS_LOOT_PAYOUT } from '../../../src/sim/systems/sectorClearance';
import { applyZoneRuns, ZoneRunsSchema, zoneRunsToSave } from '../../../src/sim/systems/zoneRuns';
import { Drop, Enemy, Health, Player, Position, Run } from '../../../src/sim/world/traits';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { actions, inv, makeSim, must, placePlayer, player, run, runState } from './helpers';

const descent = (sim: SimInternal) =>
  getSector1FloorDescent(sim) ??
  getSector2FloorDescent(sim) ??
  getSector3FloorDescent(sim) ??
  getLateFloorDescent(sim);

const enemies = (sim: SimInternal) => [...sim.world.query(Enemy, Health)];
const gear = (sim: SimInternal) =>
  [...sim.world.query(Drop, Position)].flatMap((e) => {
    const d = must(e.get(Drop));
    return d.item ? [{ tier: d.item.tier, at: must(e.get(Position)) }] : [];
  });

/** Stands on the last floor of the first Zone of a Sector, with its boss alive. */
function atBoss(sector: number, level: number): SimInternal {
  const stop = must(ROUTE[sector]);
  const sim = makeSim({ scene: 'hub', save: saveAt(sector, { level }) });
  const zone = stop.zones[0].id as never;
  [deploySector1Zone, deploySector2Zone, deploySector3Zone, deployLateZone, deployLateZone][sector]?.(
    sim,
    zone,
  );
  const d = () => must(descent(sim));
  while (true) {
    player(sim).set(Player, { ...must(player(sim).get(Player)), iframes: 1e6 });
    for (const e of enemies(sim)) e.destroy();
    run(sim, actions(), 1);
    if (d().currentFloor === d().totalFloors) break;
    placePlayer(sim, sim.level.exit.x, sim.level.exit.z);
    run(sim, actions(), 1);
    run(sim, actions({ interact: true }), 1);
  }
  run(sim, actions(), 130);
  sim.world.set(Run, { ...runState(sim), level });
  expect(enemies(sim)).toHaveLength(1);
  return sim;
}

test.each([
  [0, 1, 1],
  [0, 4, 2],
  [0, 8, 3],
  [1, 10, 3],
  [2, 20, 3],
  [3, 22, 3],
  [4, 27, 3],
])('Sector index %i at level %i: one piece of gear of tier %i and the currency', (sector, level, tier) => {
  const sim = atBoss(sector, level);
  const before = gear(sim).length;
  const { scrip, tape, redactions } = inv(sim).currencies;
  // Removed without the death path, so everything on the floor comes from the payout.
  for (const e of enemies(sim)) e.destroy();
  run(sim, actions(), 1);
  expect(
    gear(sim)
      .slice(before)
      .map((g) => g.tier),
  ).toEqual([tier]);
  expect(inv(sim).currencies).toMatchObject({
    scrip: scrip + DEFAULT_BOSS_LOOT_PAYOUT.scrip,
    tape: tape + DEFAULT_BOSS_LOOT_PAYOUT.tape,
    redactions: redactions + DEFAULT_BOSS_LOOT_PAYOUT.redactions,
  });
  run(sim, actions(), 60);
  expect(gear(sim)).toHaveLength(before + 1); // paid once
});

test('the gear lies where the boss fell', () => {
  const sim = atBoss(0, 8);
  const [boss] = enemies(sim);
  const at = { ...must(must(boss).get(Position)) };
  killEnemy(sim, must(boss), false);
  const own = gear(sim).length;
  run(sim, actions(), 1);
  const paid = gear(sim).slice(own);
  expect(paid).toHaveLength(1);
  const p = must(paid[0]).at;
  expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThan(1.5);
});

// Scenario: A resumed run pays out
test.each([0, 1, 2, 3, 4])(
  'a resumed Sector index %i counts earlier gear and the final award once',
  (sector) => {
    const sim = atBoss(sector, 25);
    const zone = must(ROUTE[sector]).zones[0].id;
    const saved = must(zoneRunsToSave(sim));
    must(saved[zone]).finds = { count: 7, best: 6 };
    applyZoneRuns(sim, ZoneRunsSchema.parse(saved));
    const before = gear(sim).length;
    killEnemy(sim, must(enemies(sim)[0]), false);
    const events = run(sim, actions(), 3);
    const lines = events.map((row) => row.ev).filter((e) => e.type === 'zoneFinds');
    expect(lines).toEqual([{ type: 'zoneFinds', count: 7 + gear(sim).length - before, best: 6 }]);
    expect(must(zoneRunsToSave(sim))[zone]?.finds).toBeUndefined();
  },
);

test('only actual gear goes into the saved run total', () => {
  const sim = atBoss(0, 25);
  const item = generateItem(sim.rng.loot, inv(sim), { tier: 3, level: 25, friction: 0 });
  spawnDrops(sim, sim.level.start.x, sim.level.start.z, [
    { what: 'item', amount: 1, tier: item.tier, item },
    { what: 'scrip', amount: 40, tier: 0, item: null },
  ]);
  const saved = ZoneRunsSchema.parse(zoneRunsToSave(sim));
  expect(saved.corroded_noir?.finds).toEqual({ count: 1, best: item.tier });
});
