/** Spec tactical-combat: a dodge at the last moment gives energy back, once and only for a real threat. */
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../../src/sim/create';
import { hurtPlayer } from '../../../../src/sim/systems/combat';
import { queueDeathBlast } from '../../../../src/sim/systems/deathBlasts';
import { noteHit } from '../../../../src/sim/systems/hitLimits';
import { Enemy, Facing, Health, Player, Position } from '../../../../src/sim/world/traits';
import {
  actions,
  type Logged,
  must,
  ofType,
  placePlayer,
  player,
  playerRec,
  refSim,
  run,
  spawn,
  tick,
} from '../helpers';

type Setup = (sim: SimInternal) => unknown;

const standin: Setup = (sim) => {
  spawn(sim, 'standin', 12, 13.3, { awake: true });
};

function arena(setup: Setup): SimInternal {
  const sim = refSim();
  placePlayer(sim, 12, 12);
  player(sim).set(Health, { hp: 1e6, max: 1e6 });
  setup(sim);
  return sim;
}

const isPlayerHit = (l: Logged) => l.ev.type === 'hit' && l.ev.player;
const refunds = (log: Logged[]) => ofType(log, 'preciseDodge');

/** Tick of the first hit on a player who stands still. */
function hitTick(setup: Setup): number {
  return must(run(arena(setup), actions(), 400).find(isPlayerHit)).tick;
}

/** Starts a dodge so that the hit falls on its step `at` (0 is the step it starts). */
function dodgeAt(setup: Setup, at: number, moveX: number, moveZ: number) {
  const hit = hitTick(setup);
  const sim = arena(setup);
  const before = run(sim, actions(), hit - at - 1 - tick(sim));
  expect(before.some(isPlayerHit)).toBe(false);
  const log = run(sim, actions({ dodge: true, moveX, moveZ }), 1);
  log.push(...run(sim, actions(), 14));
  return { sim, log };
}

describe('the window', () => {
  test.each([0, 1, 5])('a strike in step %i of the dodge pays 15 percent of the maximum', (at) => {
    const { log } = dodgeAt(standin, at, 0, 1);
    expect(log.some(isPlayerHit)).toBe(false);
    expect(refunds(log).map((l) => l.ev.energy)).toEqual([15]);
  });

  test('a strike in step 6 is evaded but pays nothing', () => {
    const { log } = dodgeAt(standin, 6, 0, 1);
    expect(log.some(isPlayerHit)).toBe(false);
    expect(refunds(log)).toEqual([]);
  });

  test('rolling out of the marker counts like rolling through it', () => {
    const { log } = dodgeAt(standin, 5, 0, -1);
    expect(log.some(isPlayerHit)).toBe(false);
    expect(refunds(log)).toHaveLength(1);
  });

  test.each([
    ['slam', 'enforcer', 13.8],
    ['lunge', 'runner', 14.5],
    ['shot', 'drone', 17],
    ['canister', 'heretic', 20],
  ] as const)('a %s pays too', (_, kind, z) => {
    const setup: Setup = (sim) => {
      spawn(sim, kind, 12, z, { awake: true });
    };
    const { log } = dodgeAt(setup, 2, 1, 0);
    expect(refunds(log)).toHaveLength(1);
  });
});

describe('no way to farm it', () => {
  // Scenario: Precision dodge in play
  test('two strikes in one dodge pay once, up to the maximum, and an empty dodge pays nothing', () => {
    const two: Setup = (sim) => {
      const pair = [spawn(sim, 'standin', 11.4, 13.2), spawn(sim, 'standin', 12.6, 13.2)];
      for (const e of pair) {
        const { x, z } = must(e.get(Position));
        const angle = Math.atan2(12 - x, 12 - z);
        e.set(Facing, { angle, prev: angle });
        e.set(Enemy, { ...must(e.get(Enemy)), awake: true, state: 'windup', stateSteps: 0 });
        must(sim.enemyExtra.get(e)).warn = 20;
      }
    };
    const still = run(arena(two), actions(), 60).filter(isPlayerHit);
    expect(still.length).toBeGreaterThanOrEqual(2);
    expect(still[0]?.tick).toBe(still[1]?.tick);
    const { sim, log } = dodgeAt(two, 2, 0, 1);
    expect(log.some(isPlayerHit)).toBe(false);
    expect(refunds(log)).toHaveLength(1);
    expect(playerRec(sim).energy).toBeCloseTo(95, 5);

    const alone = arena(() => {});
    const empty = run(alone, actions({ dodge: true, moveX: 1 }), 15);
    expect(ofType(empty, 'dodge')).toHaveLength(1);
    expect(refunds(empty)).toEqual([]);
    expect(playerRec(alone).energy).toBe(80);
  });

  test('the refund stops at the maximum', () => {
    const setup: Setup = (sim) => {
      standin(sim);
      player(sim).set(Player, { ...playerRec(sim), energy: 200, energyMax: 200 });
    };
    const { sim, log } = dodgeAt(setup, 1, 0, 1);
    expect(refunds(log)[0]?.ev.energy).toBe(20);
    expect(playerRec(sim).energy).toBe(200);
  });

  function dodging(): SimInternal {
    const sim = arena(() => {});
    run(sim, actions({ dodge: true, moveX: 1 }), 1);
    return sim;
  }
  const attack = (sim: SimInternal, threat?: string, opts = {}) => {
    sim.events.length = 0;
    hurtPlayer(sim, 10, 12, 12, 0, null, { ...(threat ? { threat } : {}), ...opts });
    return sim.events.filter((e) => e.type === 'preciseDodge').length;
  };

  // Scenario: One threat, two dodges
  test('one threat pays once across two dodges', () => {
    const sim = dodging();
    expect(attack(sim, 'shot:1')).toBe(1);
    run(sim, actions(), 60);
    run(sim, actions({ dodge: true, moveX: -1 }), 1);
    expect(playerRec(sim).state).toBe('dodge');
    expect(attack(sim, 'shot:1')).toBe(0);
    expect(attack(sim, 'shot:2')).toBe(1);
  });

  test('hazards, ticks and hits the grace period stops pay nothing', () => {
    const sim = dodging();
    expect(attack(sim)).toBe(0);
    expect(attack(sim, 'field', { tick: true })).toBe(0);
    noteHit(sim, 100, 100);
    expect(attack(sim, 'shot:1')).toBe(0);
  });

  test.each([
    ['a barrel the player blows up', (sim: SimInternal) => sim.pendingExplosions.push({ x: 12.5, z: 12 }), 0],
    [
      'the blast of a dead enemy',
      (sim: SimInternal) =>
        queueDeathBlast(sim, {
          kind: 'standin',
          x: 12.5,
          z: 12,
          radius: 4,
          damage: 10,
          level: 1,
          source: { id: 'standin' },
        }),
      2,
    ],
  ] as const)('%s hits, can be dodged and pays nothing', (_, setup, at) => {
    const { log } = dodgeAt(setup, at, 0, 0);
    expect(ofType(log, 'dodge')).toHaveLength(1);
    expect(log.some(isPlayerHit)).toBe(false);
    expect(refunds(log)).toEqual([]);
  });

  test('invulnerability without a dodge pays nothing, also after a skill broke the dodge off', () => {
    const sim = dodging();
    player(sim).set(Player, { ...playerRec(sim), state: 'idle' });
    expect(playerRec(sim).iframes).toBeGreaterThan(0);
    expect(attack(sim, 'shot:1')).toBe(0);
  });

  test('a dodge pressed in the active part counts from the step it starts, not from the press', () => {
    const sim = arena(() => {});
    do run(sim, actions({ attack: true, aimX: 20, aimZ: 12 }), 1);
    while (playerRec(sim).stateSteps < sim.p.windup);
    expect(playerRec(sim).state).toBe('attack');
    run(sim, actions({ dodge: true, moveX: 1 }), 1);
    expect(playerRec(sim).state).toBe('attack');
    expect(attack(sim, 'shot:0')).toBe(0);
    let wait = 0;
    while (playerRec(sim).state !== 'dodge' && wait++ < 20) run(sim, actions(), 1);
    expect(playerRec(sim).state).toBe('dodge');
    expect(attack(sim, 'shot:1')).toBe(1);
  });
});
