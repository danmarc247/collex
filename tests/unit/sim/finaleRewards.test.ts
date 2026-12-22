import { expect, test } from 'vitest';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { inventory, type SimInternal } from '../../../src/sim/systems/internal';
import { Drop, Run } from '../../../src/sim/traits';
import { actions, makeSim, must, run, runState } from './helpers';

function arena(): SimInternal {
  const sim = makeSim({ scene: 'reference' }) as SimInternal;
  sim.god = true;
  const r = runState(sim);
  r.level = 30;
  sim.world.set(Run, r);
  return sim;
}

/** One free roam visit: what the defeat pays at once and what lies on the floor. */
function defeat(sim: SimInternal) {
  enterFinale(sim, { freeRoam: true, chapterTold: true, sovereignRisen: true });
  const before = { ...inventory(sim.world).currencies };
  const boss = must(must(finaleRuntime(sim)).boss);
  damageEnemy(sim, boss, 1e6, { crit: false, dirX: 0, dirZ: 1, knockback: 0, stagger: 0, leech: false });
  run(sim, actions(), 61);
  run(sim, actions({ attack: true }), 1);
  expect(must(finaleRuntime(sim)).finale.defeated).toBe(true);
  const tiers = [...sim.world.query(Drop)].flatMap((e) =>
    e.get(Drop)?.item ? [must(e.get(Drop)).tier] : [],
  );
  return { tiers, scrip: inventory(sim.world).currencies.scrip - before.scrip };
}

test('Return after a refusal: the first defeat pays the full reward, in free roam as well', () => {
  const { tiers, scrip } = defeat(arena());
  expect(tiers.filter((t) => t >= 5).length).toBeGreaterThanOrEqual(4);
  expect(scrip).toBeGreaterThanOrEqual(600);
});

test('Repeat fight: normal boss loot and no first-defeat reward', () => {
  const sim = arena();
  defeat(sim);
  const again = defeat(sim);
  expect(again.scrip).toBeLessThan(600);
  expect(again.tiers.length).toBeGreaterThan(0);
  expect(again.tiers.length).toBeLessThan(5);
});
