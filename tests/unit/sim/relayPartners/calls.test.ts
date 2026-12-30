import { afterEach, describe, expect, test } from 'vitest';
import { step } from '../../../../src/sim/step';
import { damageEnemy, killEnemy } from '../../../../src/sim/systems/combat';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import {
  PARTNER,
  type PartnerCall,
  type PartnerId,
  partnerStep,
} from '../../../../src/sim/systems/relayPartners';
import { STRAGGLER_PING_MAX_HOSTILES } from '../../../../src/sim/systems/sectorClearance';
import { setSupportRole } from '../../../../src/sim/systems/supportRoles';
import { noActions } from '../../../../src/sim/world/actions';
import { Enemy, Health, Position, Run } from '../../../../src/sim/world/traits';
import { descend, enemiesOf, summonBoss } from '../../fixtures/campaignRun';
import { must, player, playerPos, spawn } from '../helpers';
import {
  callOf,
  choose,
  cleared,
  clearStage,
  closeAll,
  deploy,
  group,
  placeAt,
  reopen,
  travelHome,
  until,
} from './stage';

afterEach(closeAll);
const ZONE = 'splintered_web';

function replayWith(operator: PartnerId | null, trained = 0): SimInternal {
  const sim = trained
    ? reopen(cleared(), (save) => {
        save.relayPartners = { training: { [operator ?? 'pell']: trained } };
      })
    : cleared();
  if (operator) choose(sim, operator);
  deploy(sim, ZONE);
  const hero = player(sim);
  hero.set(Health, { hp: 1e6, max: 1e6 });
  return sim;
}
const kindOf = (sim: SimInternal): PartnerCall['kind'] | undefined => callOf(sim)?.kind;

describe('Vesper Kroll marks a flank', () => {
  // Scenario: A group comes from behind
  test('a group from behind is called once with its size and place, one from the front is not', () => {
    const sim = replayWith('kroll');
    const at = clearStage(sim, 14);
    group(sim, at, -12);
    expect(until(sim, 90, () => callOf(sim) !== null)).toBeGreaterThan(0);
    const call = must(callOf(sim));
    expect(call).toMatchObject({ kind: 'flank', operator: 'kroll', pack: 900, count: 3 });
    expect(Math.hypot(call.x - at.x, call.z - at.z)).toBeGreaterThan(PARTNER.flank.near);
    expect(until(sim, 300, () => callOf(sim) === null)).toBeGreaterThan(0);
    expect(until(sim, 700, () => callOf(sim) !== null)).toBe(-1);

    const front = replayWith('kroll');
    group(front, clearStage(front, 14), 12);
    expect(until(front, 90, () => callOf(front) !== null)).toBe(-1);
  });

  // Scenario: The reason for a call ends
  test('the call stops in the step in which the group dies, gives up, or the hero falls', () => {
    const called = () => {
      const sim = replayWith('kroll');
      const pack = group(sim, clearStage(sim, 14), -13);
      expect(until(sim, 90, () => callOf(sim) !== null)).toBeGreaterThan(0);
      return { sim, pack };
    };
    const dead = called();
    for (const e of dead.pack) killEnemy(dead.sim, e, false);
    step(dead.sim, noActions());
    expect(callOf(dead.sim)).toBeNull();

    const lost = called();
    for (const e of lost.pack) e.set(Enemy, { ...must(e.get(Enemy)), awake: false, state: 'idle' });
    // Asleep and out of sight: nothing wakes them again in this step.
    for (const e of lost.pack) e.set(Position, { ...lost.sim.level.start });
    step(lost.sim, noActions());
    expect(callOf(lost.sim)).toBeNull();

    const fallen = called();
    const run = must(fallen.sim.world.get(Run));
    fallen.sim.world.set(Run, { ...run, flow: 'dead' });
    step(fallen.sim, noActions());
    expect(callOf(fallen.sim)).toBeNull();

    const gone = called();
    travelHome(gone.sim);
    expect(callOf(gone.sim)).toBeNull();
  });

  test('helpers of a caller and a single hunter get no call', () => {
    const helpers = replayWith('kroll');
    for (const e of group(helpers, clearStage(helpers, 14), -12))
      must(helpers.enemyExtra.get(e)).called = true;
    expect(until(helpers, 90, () => callOf(helpers) !== null)).toBe(-1);
    const single = replayWith('kroll');
    group(single, clearStage(single, 14), -12, { count: 1 });
    expect(until(single, 90, () => callOf(single) !== null)).toBe(-1);
  });
});

/** Steps until an elite stand-in next to the hero winds up, and the steps from there to the call. */
function eliteCast(sim: SimInternal, role?: 'caller') {
  const at = clearStage(sim, 6);
  const near = placeAt(at, 2.4);
  const elite = spawn(sim, 'enforcer', near.x, near.z, { pack: 901, elite: true, level: 27, awake: true });
  if (role) setSupportRole(sim, elite, role);
  const winds = () => elite.get(Enemy)?.state === 'windup';
  expect(until(sim, 600, winds)).toBeGreaterThan(0);
  return { elite, winds };
}

describe('Dr. Maren Solis names a cast', () => {
  // Scenario: A dangerous attack winds up
  test('an elite attack is named while it winds up, and the name goes when it lands', () => {
    const sim = replayWith('solis');
    const { elite, winds } = eliteCast(sim);
    until(sim, 60, () => callOf(sim) !== null || !winds());
    const call = must(callOf(sim));
    expect(call).toMatchObject({ kind: 'cast', operator: 'solis', cast: 'slam', entity: Number(elite) });
    expect(winds()).toBe(true);
    expect(until(sim, 90, () => callOf(sim) === null)).toBeGreaterThan(0);
    expect(winds()).toBe(false);
  });

  test('the name goes in the step in which the attack is broken or its enemy dies', () => {
    for (const end of ['stagger', 'death'] as const) {
      const sim = replayWith('solis');
      const { elite } = eliteCast(sim);
      until(sim, 60, () => callOf(sim) !== null);
      expect(kindOf(sim)).toBe('cast');
      if (end === 'death') killEnemy(sim, elite, false);
      else elite.set(Enemy, { ...must(elite.get(Enemy)), state: 'stagger', stateSteps: 0 });
      step(sim, noActions());
      expect(callOf(sim), end).toBeNull();
    }
  });

  test('an elite ability without a wind-up is named by its mark on the floor, until its enemy is broken', () => {
    for (const [arc, name] of [
      [Math.PI * 2, 'circle'],
      [0.1, 'beam'],
    ] as const) {
      const sim = replayWith('solis');
      // Out of its wake range, so its own attacks stay away and the mark is the only thing to name.
      const at = placeAt(clearStage(sim, 14), 14.5);
      const elite = spawn(sim, 'heretic', at.x, at.z, { pack: 902, elite: true, level: 27, awake: false });
      step(sim, noActions());
      const { events } = sim;
      events.push({
        type: 'telegraph',
        entity: Number(elite),
        kind: 'heretic',
        ...at,
        angle: 0,
        arc,
        range: 2,
        steps: 45,
      });
      partnerStep(sim);
      until(sim, 30, () => callOf(sim) !== null);
      expect(callOf(sim)).toMatchObject({ kind: 'cast', cast: name, entity: Number(elite) });
      elite.set(Enemy, { ...must(elite.get(Enemy)), state: 'stagger', stateSteps: 0 });
      step(sim, noActions());
      expect(callOf(sim)).toBeNull();
    }
  });

  test('every boss attack she names is the one that is marked on the floor', () => {
    const sim = replayWith('solis');
    const boss = summonBossOnLastFloor(sim);
    const named = new Set<string>();
    until(sim, 1800, () => {
      const call = callOf(sim);
      if (call?.kind === 'cast') {
        expect(call.entity).toBe(Number(boss));
        named.add(call.cast);
      }
      return named.size >= 2;
    });
    expect(named.size).toBeGreaterThanOrEqual(2);
  });
});

function summonBossOnLastFloor(sim: SimInternal) {
  for (let floor = 1; floor < 3; floor++) {
    for (const e of enemiesOf(sim)) killEnemy(sim, e, false);
    sim.pendingExplosions.length = 0;
    step(sim, noActions());
    descend(sim);
  }
  const boss = summonBoss(sim);
  const at = must(boss.get(Position));
  player(sim).set(Position, { x: at.x + 3, z: at.z });
  player(sim).set(Health, { hp: 1e6, max: 1e6 });
  boss.set(Health, { hp: 1e7, max: 1e7 });
  damageEnemy(sim, boss, 1, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0, leech: false });
  return boss;
}

describe('Pell Hargreave points to the last enemies', () => {
  /** Leaves `count` sleeping enemies, those farthest from the start. */
  function leave(sim: SimInternal, count: number) {
    const start = playerPos(sim);
    const far = enemiesOf(sim)
      .map((e) => ({ e, at: must(e.get(Position)) }))
      .sort(
        (a, b) =>
          Math.hypot(b.at.x - start.x, b.at.z - start.z) - Math.hypot(a.at.x - start.x, a.at.z - start.z),
      );
    for (const { e } of far.slice(count)) killEnemy(sim, e, false);
    sim.pendingExplosions.length = 0;
    return far.slice(0, count).map(({ e }) => e);
  }

  // Scenario: The last enemies are out of sight
  test('eight left: a point on the way, until the radar takes over at five', () => {
    const sim = replayWith('pell');
    const last = leave(sim, 9);
    expect(until(sim, 60, () => callOf(sim) !== null)).toBe(-1);
    killEnemy(sim, must(last.pop()), false);
    expect(until(sim, 30, () => callOf(sim) !== null)).toBeGreaterThan(0);
    const call = must(callOf(sim));
    expect(call).toMatchObject({ kind: 'last', operator: 'pell', count: 8 });
    const hero = playerPos(sim);
    expect(Math.hypot(call.x - hero.x, call.z - hero.z)).toBeLessThan(PARTNER.last.ahead + 2);
    while (last.length > STRAGGLER_PING_MAX_HOSTILES) {
      expect(callOf(sim)).toMatchObject({ kind: 'last', count: last.length });
      killEnemy(sim, must(last.pop()), false);
      step(sim, noActions());
    }
    expect(callOf(sim)).toBeNull();
    expect(sim.nav.pursuit === undefined || sim.nav.pursuit.target === sim.nav.target).toBe(true);
  });

  test('following the point again and again leads to the enemy', () => {
    const sim = replayWith('pell');
    leave(sim, 7);
    expect(until(sim, 30, () => callOf(sim) !== null)).toBeGreaterThan(0);
    const nearest = () => {
      const h = playerPos(sim);
      return Math.min(
        ...enemiesOf(sim).map((e) =>
          Math.hypot(must(e.get(Position)).x - h.x, must(e.get(Position)).z - h.z),
        ),
      );
    };
    for (let i = 0; i < 6000 && callOf(sim); i++) {
      const call = must(callOf(sim));
      step(sim, { ...noActions(), moveTo: { x: call.x, z: call.z } });
    }
    expect(nearest()).toBeLessThan(PARTNER.last.near + 1);
  });
});

describe('training makes the call come earlier', () => {
  test('a trained operator sees farther, names sooner and counts earlier', () => {
    const distance = (trained: number) => {
      const sim = replayWith('kroll', trained);
      const at = clearStage(sim, 14);
      const pack = group(sim, at, -13.5);
      // Held at 19 m: only the reach of a trained operator covers it.
      let heard = false;
      for (let i = 0; i < 40; i++) {
        for (const [n, e] of pack.entries()) e.set(Position, placeAt(at, -19, n - 1));
        step(sim, noActions());
        heard ||= callOf(sim) !== null;
      }
      return heard;
    };
    expect([distance(0), distance(PARTNER.maxRank)]).toEqual([false, true]);

    const delay = (trained: number) => {
      const sim = replayWith('solis', trained);
      eliteCast(sim);
      return callOf(sim) ? 0 : until(sim, 60, () => callOf(sim) !== null);
    };
    const [untrained, trained] = [delay(0), delay(PARTNER.maxRank)];
    expect(trained).toBeGreaterThanOrEqual(0);
    expect(untrained - trained).toBeGreaterThanOrEqual(PARTNER.lookEvery);
  });
});

// Scenario: No partner outside scaled replays
test('nobody speaks without a choice, in the outpost, or in the run of another zone', () => {
  const alone = replayWith(null);
  group(alone, clearStage(alone, 14), -12);
  expect(until(alone, 90, () => callOf(alone) !== null)).toBe(-1);

  const sim = replayWith('kroll');
  travelHome(sim);
  expect(callOf(sim)).toBeNull();
  deploy(sim, 'synaptic_cortex');
  group(sim, clearStage(sim, 14), -12);
  expect(until(sim, 90, () => callOf(sim) !== null)).toBe(-1);
});
