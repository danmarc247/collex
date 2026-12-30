import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../../src/sim/create';
import { getEnemyAilmentState } from '../../../../src/sim/systems/ailmentCombos';
import { setActiveChassisProfile } from '../../../../src/sim/systems/chassisProfiles';
import { damageEnemy } from '../../../../src/sim/systems/combat';
import { createSkillLoadout, getSkillLoadout, type SkillId } from '../../../../src/sim/systems/skills';
import { assignSkill } from '../../../../src/sim/systems/skills/loadout';
import { Health, Position, Run } from '../../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  hpOf,
  invulnerable,
  type Logged,
  must,
  ofType,
  placePlayer,
  refSim,
  run,
  runState,
  spawn,
} from '../helpers';

const IDLE = actions();
const HP = 9000;

function arena(level = 3): SimInternal {
  const sim = refSim();
  sim.world.set(Run, { ...runState(sim), level });
  Object.assign(getSkillLoadout(sim), createSkillLoadout());
  invulnerable(sim);
  placePlayer(sim, 12, 12);
  return sim;
}

/** A sturdy enemy that stands where it was put. */
function dummy(sim: SimInternal, x: number, z: number): Entity {
  const e = spawn(sim, 'enforcer', x, z, { level: 3, awake: true });
  e.set(Health, { hp: HP, max: HP });
  return e;
}

/** The first step fits health to the level; after it the target is made sturdy again. */
function settle(sim: SimInternal, foes: readonly Entity[]): void {
  run(sim, IDLE, 1);
  for (const e of foes) e.set(Health, { hp: HP, max: HP });
}

function shock(sim: SimInternal, e: Entity): void {
  Object.assign(getEnemyAilmentState(sim, e).slots.shock, { active: true, stacks: 1, remainingSteps: 6000 });
}

const arcs = (log: Logged[]) => ofType(log, 'heroEffect').filter(({ ev }) => ev.effect === 'arc');

/** Holds the attack through one whole chain while everyone stands still. */
function chain(sim: SimInternal, spots: readonly [Entity, number, number][], steps = 130): Logged[] {
  settle(
    sim,
    spots.map(([e]) => e),
  );
  return run(sim, actions({ attack: true, aimX: 12, aimZ: 14 }), steps, () => {
    for (const [e, x, z] of spots) if (sim.world.has(e) && e.has(Position)) e.set(Position, { x, z });
  });
}

const finisher = (stagger = 24) => ({
  dirX: 0,
  dirZ: 1,
  knockback: 0,
  stagger,
  finisher: {},
});

// Scenario: Impact and execution in play
describe('a melee finisher on a shocked enemy', () => {
  test('the third strike of the chain arcs once to the nearest neighbour, and nothing follows', () => {
    const sim = arena();
    const a = dummy(sim, 12, 14);
    const b = dummy(sim, 12, 17.5);
    const c = dummy(sim, 12, 21);
    for (const e of [a, b, c]) shock(sim, e);
    const log = chain(sim, [
      [a, 12, 14],
      [b, 12, 17.5],
      [c, 12, 21],
    ]);
    const swings = ofType(log, 'swing');
    const got = arcs(log);
    expect(swings.length).toBeGreaterThanOrEqual(3);
    expect(got).toHaveLength(Math.floor(swings.length / 3));
    expect(must(got[0]).tick).toBe(must(swings[2]).tick);
    expect(must(got[0]).ev).toMatchObject({ x: 12, z: 14, line: { x: 12, z: 17.5 } });
    expect(hpOf(b)).toBeLessThan(HP);
    expect(hpOf(c)).toBe(HP);
  });

  test('without shock there is no arc', () => {
    const sim = arena();
    const a = dummy(sim, 12, 14);
    const b = dummy(sim, 12, 17.5);
    const log = chain(sim, [
      [a, 12, 14],
      [b, 12, 17.5],
    ]);
    expect(ofType(log, 'swing').length).toBeGreaterThanOrEqual(3);
    expect(arcs(log)).toHaveLength(0);
    expect(hpOf(b)).toBe(HP);
  });

  test('a finisher through a whole shocked pack still arcs once', () => {
    const sim = arena();
    const spots = [
      [dummy(sim, 12, 14), 12, 14],
      [dummy(sim, 14, 12), 14, 12],
      [dummy(sim, 10, 12), 10, 12],
    ] as [Entity, number, number][];
    for (const [e] of spots) shock(sim, e);
    const log = chain(sim, spots);
    const thirds = ofType(log, 'swing').filter((_, i) => i % 3 === 2).length;
    expect(arcs(log)).toHaveLength(thirds);
  });

  test('it deals half of the damage of the finisher', () => {
    const sim = arena();
    const a = dummy(sim, 12, 14);
    const b = dummy(sim, 12, 17);
    shock(sim, a);
    const dealt = damageEnemy(sim, a, 200, finisher());
    expect(HP - hpOf(b)).toBeCloseTo(dealt * 0.5, 0);
  });

  test('a finisher that kills still arcs', () => {
    const sim = arena();
    const a = dummy(sim, 12, 14);
    const b = dummy(sim, 12, 17);
    a.set(Health, { hp: 5, max: 5 });
    shock(sim, a);
    damageEnemy(sim, a, 200, finisher());
    expect(hpOf(b)).toBeLessThan(HP);
  });

  test('of two equally near enemies the older one is hit', () => {
    const sim = arena();
    const a = dummy(sim, 12, 12);
    const first = dummy(sim, 15, 12);
    const second = dummy(sim, 9, 12);
    shock(sim, a);
    damageEnemy(sim, a, 200, finisher());
    expect([hpOf(first) < HP, hpOf(second) < HP]).toEqual([true, false]);
  });

  test('nobody further than 5 m away is hit', () => {
    const sim = arena();
    const a = dummy(sim, 12, 12);
    const far = dummy(sim, 12, 17.2);
    shock(sim, a);
    damageEnemy(sim, a, 200, finisher());
    expect(hpOf(far)).toBe(HP);
    expect(sim.events.some((e) => e.type === 'heroEffect')).toBe(false);
  });

  test('a secondary or delayed hit starts none, and the arc starts no Shatter', () => {
    const sim = arena();
    const a = dummy(sim, 12, 12);
    const b = dummy(sim, 12, 15);
    shock(sim, a);
    damageEnemy(sim, a, 200, { ...finisher(), secondary: true });
    damageEnemy(sim, a, 200, { ...finisher(), delayed: true });
    expect(hpOf(b)).toBe(HP);
    Object.assign(getEnemyAilmentState(sim, b).slots.cryo, { active: true, stacks: 1, remainingSteps: 600 });
    sim.events.length = 0;
    damageEnemy(sim, a, 200, finisher(60));
    expect(hpOf(b)).toBeLessThan(HP);
    expect(sim.events.map((e) => e.type as string)).not.toContain('ailmentCombo');
    expect(getEnemyAilmentState(sim, b).slots.cryo.active).toBe(true);
  });
});

describe('which attacks are finishers', () => {
  function cast(id: SkillId): Logged[] {
    const sim = arena();
    if (id === 'arc_discharge') setActiveChassisProfile(sim, 'arc_technician');
    assignSkill(getSkillLoadout(sim), 0, id);
    const a = dummy(sim, 12, 14);
    const b = dummy(sim, 12, 17.9);
    shock(sim, a);
    settle(sim, [a, b]);
    const still = () => {
      a.set(Position, { x: 12, z: 14 });
      b.set(Position, { x: 12, z: 17.9 });
    };
    const log = run(sim, actions({ skill1: true, aimX: 12, aimZ: 14 }), 1);
    return [...log, ...run(sim, IDLE, 60, still)];
  }

  test.each(['rebar_sweep', 'pneumatic_breach', 'arc_discharge'] as const)('%s is one', (id) => {
    expect(arcs(cast(id))).toHaveLength(1);
  });

  test.each(['sodium_flare', 'rail_overwatch', 'rail_lock', 'blood_orbit'] as const)('%s is not', (id) => {
    expect(arcs(cast(id))).toHaveLength(0);
  });

  test.each(['rifle', 'shotgun'] as const)('no shot of the %s is one', (weapon) => {
    const sim = arena();
    equipWeapon(sim, weapon);
    const a = dummy(sim, 12, 14);
    const b = dummy(sim, 12, 18.5);
    shock(sim, a);
    const log = chain(sim, [
      [a, 12, 14],
      [b, 12, 18.5],
    ]);
    expect(ofType(log, 'shot').length).toBeGreaterThanOrEqual(3);
    expect(arcs(log)).toHaveLength(0);
  });
});
