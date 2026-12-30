/** Spec tactical-combat: lesser enemies flinch briefly and then cannot be staggered for a while. */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import type { SimInternal } from '../../../../src/sim/create';
import { applyEnemyAilmentBuildup } from '../../../../src/sim/systems/ailmentCombos';
import { damageEnemy } from '../../../../src/sim/systems/combat';
import { setStaggered } from '../../../../src/sim/systems/relics/runtime';
import { ENEMY } from '../../../../src/sim/tuning';
import { Enemy, Health } from '../../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  invulnerable,
  must,
  ofType,
  placePlayer,
  refSim,
  run,
  spawn,
} from '../helpers';

const IMMUNE = 60;

const tough = (e: Entity): Entity => {
  e.set(Health, { hp: 1e7, max: 1e7 });
  return e;
};
const staggered = (e: Entity) => must(e.get(Enemy)).state === 'stagger';
const strike = (sim: SimInternal, e: Entity) =>
  damageEnemy(sim, e, 1, { dirX: 0, dirZ: 1, knockback: 0, stagger: 400, leech: false });

/** Length of every stagger, and of every pause between two of them, in steps. */
function rhythm(sim: SimInternal, e: Entity, steps: number, each: (i: number) => void) {
  const flinches: number[] = [];
  const pauses: number[] = [];
  let was = false;
  let since = 0;
  run(sim, actions(), steps, (i) => {
    const now = staggered(e);
    if (now !== was) {
      (was ? flinches : pauses).push(since);
      was = now;
      since = 0;
    }
    since++;
    invulnerable(sim, 10);
    each(i);
  });
  return { flinches, pauses: pauses.slice(1) };
}

// Scenario: Flinch of a lesser enemy
// Scenario: Firm after a flinch
test.each([
  ['a warm', false],
  ['a chilled', true],
])('%s lesser enemy under constant blows flinches 9 to 15 steps and then stands 60', (_, cold) => {
  const sim = refSim();
  const e = tough(spawn(sim, 'standin', 5, 5, { awake: true }));
  const { flinches, pauses } = rhythm(sim, e, 600, () => {
    if (cold) applyEnemyAilmentBuildup(sim, e, 'cryo', 100);
    strike(sim, e);
  });
  expect(flinches.length).toBeGreaterThan(5);
  for (const steps of flinches) {
    expect(steps).toBeGreaterThanOrEqual(9);
    expect(steps).toBeLessThanOrEqual(15);
  }
  for (const steps of pauses) expect(steps).toBeGreaterThanOrEqual(IMMUNE);
});

test('relics and the light cone cannot stagger an enemy that has just flinched', () => {
  const sim = refSim();
  const e = tough(spawn(sim, 'standin', 5, 5, { awake: true }));
  expect(setStaggered(sim, e)).toBe(true);
  const { flinches, pauses } = rhythm(sim, e, 400, () => setStaggered(sim, e));
  expect(Math.max(...flinches)).toBeLessThanOrEqual(15);
  expect(Math.min(...pauses)).toBeGreaterThanOrEqual(IMMUNE);
});

test('elites keep their full stagger and can be staggered again at once', () => {
  const sim = refSim();
  const e = tough(spawn(sim, 'standin', 5, 5, { awake: true, elite: true }));
  strike(sim, e);
  run(sim, actions(), ENEMY.staggerSteps - 1);
  expect(staggered(e)).toBe(true);
  run(sim, actions(), 1);
  expect(staggered(e)).toBe(false);
  strike(sim, e);
  expect(staggered(e)).toBe(true);
});

// Scenario: Reaction and contrast in play
test.each(['halberd', 'baton', 'shotgun'] as const)(
  'a pack under a steady %s still gets its strikes out, next to an elite that winds up',
  (weapon) => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipWeapon(sim, weapon);
    sim.p.stats.staggerPct = 300;
    const pack = [-1, 0, 1].map((i) => tough(spawn(sim, 'standin', 12 + i, 13.4, { awake: true })));
    const elite = tough(spawn(sim, 'enforcer', 12, 14.6, { awake: true, elite: true }));
    const longest = new Map<Entity, number>();
    const now = new Map<Entity, number>();
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 900, () => {
      invulnerable(sim, 10);
      placePlayer(sim, 12, 12);
      for (const e of pack) {
        now.set(e, staggered(e) ? (now.get(e) ?? 0) + 1 : 0);
        longest.set(e, Math.max(longest.get(e) ?? 0, now.get(e) ?? 0));
      }
    });
    expect(Math.max(...longest.values())).toBeGreaterThan(0);
    expect(Math.max(...longest.values())).toBeLessThanOrEqual(15);
    const marks = ofType(log, 'telegraph').map((l) => l.ev);
    expect(marks.some((m) => m.entity === (elite as number))).toBe(true);
    for (const e of pack)
      expect(
        marks.some((m) => m.entity === (e as number)),
        weapon,
      ).toBe(true);
  },
);
