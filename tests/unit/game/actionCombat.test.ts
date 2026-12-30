import { describe, expect, test } from 'vitest';
import { createActionCombat } from '../../../src/game/hudSync/actionCombat';
import { entityIndex } from '../../../src/sim/core';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { RATING } from '../../../src/sim/tuning';
import type { SimEvent } from '../../../src/sim/world/events';
import { Player, Run } from '../../../src/sim/world/traits';
import { hpOf, refSim, spawn } from '../sim/helpers';

const debris: SimEvent = { type: 'propBreak', x: 1, z: 2, kind: 'crate' };
const hit: SimEvent = {
  type: 'hit',
  x: 1,
  z: 2,
  target: 22,
  crit: false,
  player: false,
  killed: true,
  amount: 42,
  environment: true,
};
const empty = { streak: 0, streakSteps: 0 };
describe('Action Combat', () => {
  test('Streak below 3 stays hidden across consecutive kills', () => {
    const feed = createActionCombat();
    for (const streak of [1, 2])
      expect(feed.read(streak, [], { streak, streakSteps: RATING.streakWindow })).toBeNull();
  });
  test.each([
    [0, null],
    [2, null],
    [3, 'chain'],
    [5, 'chain'],
    [6, 'surge'],
    [9, 'surge'],
    [10, 'rupture'],
    [14, 'rupture'],
    [15, 'blackout'],
    [302, 'blackout'],
  ] as const)('kill count %i', (streak, kind) => {
    const feed = createActionCombat();
    const stamp = feed.read(1, [], { streak, streakSteps: RATING.streakWindow });
    expect(stamp?.kind ?? null).toBe(kind);
    if (kind) expect(stamp).toMatchObject({ count: streak, remaining: 1 });
  });
  test('timer follows simulation, reuses frozen frames and clears with the streak', () => {
    const feed = createActionCombat();
    const run = { streak: 5, streakSteps: RATING.streakWindow / 2 };
    const stamp = feed.read(45, [], run);
    expect(stamp?.remaining).toBe(0.5);
    expect(feed.read(45, [], run)).toBe(stamp);
    expect(feed.read(46, [], empty)).toBeNull();
  });
  test('chain extends with another break but expires at the exact step', () => {
    const feed = createActionCombat();
    expect(feed.read(1, [debris, debris], empty)).toBeNull();
    expect(feed.read(120, [debris], empty)).toMatchObject({ kind: 'wreckage', count: 3, remaining: 1 });
    expect(feed.read(180, [], empty)?.remaining).toBe(0.5);
    expect(feed.read(240, [debris], empty)).toBeNull();
  });
  test('only actual fatal environmental hits take priority and each is counted once', () => {
    const feed = createActionCombat();
    const ev = Object.freeze([
      hit,
      { ...hit, killed: false },
      { ...hit, player: true },
      { ...hit, environment: undefined },
      { ...hit, target: 23 },
      debris,
      debris,
      debris,
    ]);
    const run = Object.freeze({ streak: 9, streakSteps: 168 });
    const stamp = feed.read(21, ev, run);
    expect(stamp).toMatchObject({ kind: 'backfire', count: 2 });
    expect(feed.read(21, ev, run)).toBe(stamp);
    expect(feed.read(141, [], run)?.kind).toBe('surge');
  });
  test('travel and a rewound clock invalidate old events', () => {
    const feed = createActionCombat();
    feed.read(24, [debris, debris, hit], empty);
    feed.reset();
    expect(feed.read(24, [debris], empty)).toBeNull();
    feed.read(25, [hit], empty);
    expect(feed.read(2, [], empty)).toBeNull();
  });
  test('attribution changes no damage, rating, streak, player stats or loot', () => {
    function fight(environment: boolean) {
      const sim = refSim(7);
      const e = spawn(sim, 'standin', 12, 13);
      damageEnemy(sim, e, hpOf(e) * 100, { dirX: 1, dirZ: 0, stagger: 0, knockback: 0, environment });
      const run = sim.world.get(Run);
      if (!run) throw Error('missing run');
      const feed = createActionCombat();
      expect(feed.read(1, sim.events, run)?.kind).toBe(environment ? 'backfire' : undefined);
      return {
        run,
        player: sim.player?.get(Player),
        events: sim.events
          .filter((e) => e.type !== 'hit')
          .map((e) =>
            'entity' in e && e.entity !== undefined ? { ...e, entity: entityIndex(e.entity) } : e,
          ),
      };
    }
    expect(fight(true)).toEqual(fight(false));
  });
});
