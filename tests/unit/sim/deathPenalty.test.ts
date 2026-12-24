/** A death costs the same whether the player presses REDEPLOY or closes the game on the death screen. */
import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { deathCost } from '../../../src/sim/systems/deathPenalty';
import { respawn } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { playerDies } from '../../../src/sim/systems/playerDeath';
import { noActions } from '../../../src/sim/world/actions';
import { Inventory, Run } from '../../../src/sim/world/traits';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { deployZone, descend, descentOf, killAll } from '../fixtures/campaignRun';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function start(save?: ExtendedSaveData): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  return sim;
}

const saved = (sim: SimInternal): ExtendedSaveData => {
  const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
  if (!save) throw new Error('save refused');
  return save;
};

/** What a death may change: money, XP, the count of deaths and the floors reached. */
function state(sim: SimInternal) {
  const save = saved(sim);
  return {
    scrip: save.inventory.currencies.scrip,
    xp: save.run.xp,
    level: save.run.level,
    deaths: save.run.deaths,
    sector1: save.sector1Progress,
    sector2: save.sector2Progress,
    sector3: save.sector3Progress,
    resume: save.resume,
    zoneRuns: save.zoneRuns,
    paidEnemies: save.paidEnemies,
  };
}

/** Dead on floor 2 of this Zone at Unit Level 25. */
function deadOnFloor2(depth: number, zoneId: string): SimInternal {
  const sim = start(saveAt(depth));
  deployZone(sim, zoneId);
  killAll(sim);
  step(sim, noActions());
  descend(sim);
  expect(descentOf(sim)?.currentFloor).toBe(2);
  sim.world.set(Run, { ...sim.world.get(Run), level: 25, xp: 1000 });
  const inv = sim.world.get(Inventory);
  if (!inv) throw new Error('no inventory');
  inv.currencies.scrip = 1000;
  playerDies(sim);
  step(sim, noActions());
  expect(sim.world.get(Run)?.flow).toBe('dead');
  return sim;
}

const FIRST_ZONES = ROUTE.map((stop) => [stop.zones[0].id, stop.depth] as const);

describe('Game closed on the death screen', () => {
  test.each(FIRST_ZONES)('%s: costs the same as REDEPLOY', (zoneId, depth) => {
    const pressed = deadOnFloor2(depth, zoneId);
    expect(deathCost(pressed.world)).toBe(100);
    respawn(pressed);
    expect(deathCost(pressed.world)).toBe(0);
    step(pressed, noActions());

    const closed = start(saved(deadOnFloor2(depth, zoneId)));
    step(closed, noActions());

    expect(state(pressed)).toMatchObject({ scrip: 900, deaths: 1 });
    expect(state(closed)).toEqual(state(pressed));
  });

  test('loading again never books the death a second time', () => {
    let sim = start(saved(deadOnFloor2(0, 'corroded_noir')));
    const once = state(sim);
    for (let i = 0; i < 3; i++) {
      step(sim, noActions());
      respawn(sim);
      sim = start(saved(sim));
    }
    expect(state(sim)).toEqual(once);
    expect(once).toMatchObject({ scrip: 900, deaths: 1 });
  });

  test('the death is booked when it happens; REDEPLOY only moves the player', () => {
    const sim = deadOnFloor2(0, 'corroded_noir');
    const dead = state(sim);
    expect(dead).toMatchObject({ scrip: 900, deaths: 1 });
    respawn(sim);
    expect(sim.world.get(Run)).toMatchObject({ flow: 'playing', scene: 'hub' });
    expect(state(sim)).toEqual(dead);
  });

  test('a death that no blow caused is booked by REDEPLOY, once', () => {
    const sim = deadOnFloor2(0, 'corroded_noir');
    respawn(sim);
    step(sim, noActions());
    sim.world.set(Run, { ...sim.world.get(Run), flow: 'dead' });
    respawn(sim);
    expect(state(sim)).toMatchObject({ scrip: 810, deaths: 2 });
  });

  test('a second death is booked again', () => {
    const sim = deadOnFloor2(0, 'corroded_noir');
    respawn(sim);
    step(sim, noActions());
    deployZone(sim, 'corroded_noir');
    playerDies(sim);
    step(sim, noActions());
    expect(state(sim)).toMatchObject({ scrip: 810, deaths: 2 });
  });
});
