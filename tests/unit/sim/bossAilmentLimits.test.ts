/** Spec enemy-ailment-combos: ailments and stuns are weaker on bosses. */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import {
  applyEnemyAilmentBuildup,
  applyEnemyImpact,
  COMBO_DETONATION_DEFS,
  enemyActionSpeedMult,
  enemyIncomingDamageMult,
  enemyMoveSpeedMult,
} from '../../../src/sim/systems/ailmentCombos';
import { ailmentText } from '../../../src/sim/systems/ailmentTexts';
import { BOSS_AILMENT_LIMITS } from '../../../src/sim/systems/bossAilmentLimits';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { skillAilments } from '../../../src/sim/systems/playerAilments';
import { ENEMY } from '../../../src/sim/tuning';
import { Enemy, Health, Run } from '../../../src/sim/world/traits';
import { actions, invulnerable, must, refSim, run, runState, spawn } from './helpers';

const KINDS = [
  ['an elite', 'enforcer', true],
  ['a boss', 'understudy', false],
] as const;

describe('effect per ailment', () => {
  test.each(KINDS)('three stacks of shock on %s', (_, kind, elite) => {
    const sim = refSim();
    const e = spawn(sim, kind, 5, 5, { elite });
    for (let i = 0; i < 3; i++) applyEnemyAilmentBuildup(sim, e, 'shock', 100);
    const bonus = kind === 'understudy' ? BOSS_AILMENT_LIMITS.damageBonus : 0.6;
    expect(enemyIncomingDamageMult(sim, e)).toBeCloseTo(1 + bonus);
  });

  test.each(KINDS)('cold on %s', (_, kind, elite) => {
    const sim = refSim();
    const e = spawn(sim, kind, 5, 5, { elite });
    applyEnemyAilmentBuildup(sim, e, 'cryo', 100);
    const speed = kind === 'understudy' ? 1 - BOSS_AILMENT_LIMITS.slow : 0.5;
    expect(enemyMoveSpeedMult(sim, e)).toBeCloseTo(speed);
    expect(enemyActionSpeedMult(sim, e)).toBeCloseTo(speed);
  });
});

test('a boss staggers for at most 1 s, and then not again for 8 s', () => {
  const sim = refSim();
  const boss = spawn(sim, 'understudy', 5, 5, { awake: true });
  boss.set(Health, { hp: 1e7, max: 1e7 });
  const starts: number[] = [];
  const ends: number[] = [];
  let before = false;
  run(sim, actions(), 1500, (i) => {
    invulnerable(sim, 10);
    damageEnemy(sim, boss, 1, { dirX: 0, dirZ: 1, knockback: 0, stagger: 400, leech: false });
    const now = must(boss.get(Enemy)).state === 'stagger';
    if (now && !before) starts.push(i);
    if (!now && before) ends.push(i);
    before = now;
  });
  expect(starts.length).toBeGreaterThanOrEqual(2);
  expect(must(ends[0]) - must(starts[0])).toBeLessThanOrEqual(BOSS_AILMENT_LIMITS.stopSteps);
  expect(must(starts[1]) - must(ends[0])).toBeGreaterThanOrEqual(BOSS_AILMENT_LIMITS.stopImmunitySteps - 1);
  expect(ENEMY.staggerSteps).toBeLessThanOrEqual(BOSS_AILMENT_LIMITS.stopSteps);
});

describe('combos that scale with health', () => {
  const HP = 10_000;
  const SHATTER = COMBO_DETONATION_DEFS.shatter;
  const full = SHATTER.baseDamage + HP * SHATTER.healthScalePct;
  const own = SHATTER.baseDamage + HP * BOSS_AILMENT_LIMITS.comboHealthShare;
  const hp = (e: Entity) => must(e.get(Health)).hp;

  function frozen(sim: SimInternal, kind: 'enforcer' | 'understudy', x: number, elite = false): Entity {
    const e = spawn(sim, kind, x, 5, { elite, awake: true });
    e.set(Health, { hp: HP, max: HP });
    return e;
  }
  /** What a target loses through Shatter alone, when a hit of `hitDamage` sets it off. */
  function shatterLoss(sim: SimInternal, e: Entity, hitDamage?: number): number {
    applyEnemyAilmentBuildup(sim, e, 'cryo', 100);
    const before = hp(e);
    expect(applyEnemyImpact(sim, e, 50, undefined, { hitDamage })?.combo).toBe('shatter');
    return before - hp(e);
  }

  test('five Shatters set off by hits of 1 damage hardly hurt a boss', () => {
    const sim = refSim();
    const r = runState(sim);
    sim.world.set(Run, { ...r, level: 9 });
    const boss = frozen(sim, 'understudy', 5);
    let lost = 0;
    for (let i = 0; i < 5; i++) {
      applyEnemyAilmentBuildup(sim, boss, 'cryo', 100);
      const before = hp(boss);
      const hit = damageEnemy(sim, boss, 1, { dirX: 0, dirZ: 1, knockback: 0, stagger: 20, leech: false });
      expect(before - hp(boss)).toBeGreaterThan(hit);
      expect(before - hp(boss)).toBeLessThanOrEqual(hit * (1 + BOSS_AILMENT_LIMITS.comboPerHit) + 0.01);
      lost += before - hp(boss);
      run(sim, actions(), SHATTER.cooldownSteps + 1, () => invulnerable(sim, 10));
    }
    expect(lost).toBeLessThan(10);
  });

  test('a strong hit on a boss is limited by the share of its health', () => {
    const sim = refSim();
    expect(shatterLoss(sim, frozen(sim, 'understudy', 5), 1e6)).toBeCloseTo(own);
  });

  test.each([false, true])('a normal enemy or elite takes the full share (elite: %s)', (elite) => {
    const sim = refSim();
    expect(shatterLoss(sim, frozen(sim, 'enforcer', 5, elite), 1)).toBeCloseTo(full);
  });

  test.each([
    ['a weak hit', 10, 10 * BOSS_AILMENT_LIMITS.comboPerHit],
    ['a strong hit', 1e6, own * SHATTER.secondaryShare],
  ])('a boss next to the target is limited too, with %s', (_, hitDamage, expected) => {
    const sim = refSim();
    const target = frozen(sim, 'enforcer', 5);
    const boss = frozen(sim, 'understudy', 6.5);
    expect(shatterLoss(sim, target, hitDamage)).toBeCloseTo(full);
    expect(HP - hp(boss)).toBeCloseTo(expected);
  });

  test('enemies next to a boss take the full splash', () => {
    const sim = refSim();
    const boss = frozen(sim, 'understudy', 5);
    const add = frozen(sim, 'enforcer', 6.5);
    shatterLoss(sim, boss, 10);
    expect(HP - hp(add)).toBeCloseTo(full * SHATTER.secondaryShare);
  });

  test.each(Object.entries(TILESET_ECOLOGIES))(
    'the floor and zone bosses of %s count as bosses',
    (_, eco) => {
      expect(eco.boss.baseKind).toBe('understudy');
    },
  );

  test('the Pale Sovereign counts as a boss', () => {
    const sim = refSim();
    enterFinale(sim, { freeRoam: false, chapterTold: false, sovereignRisen: true });
    run(sim, actions({ attack: true }), 1);
    const boss = must(finaleRuntime(sim)?.boss);
    boss.set(Health, { hp: HP, max: HP });
    expect(shatterLoss(sim, boss, 10)).toBeCloseTo(10 * BOSS_AILMENT_LIMITS.comboPerHit);
  });
});

test('the texts say what bosses do differently', () => {
  expect(ailmentText(skillAilments('arc_discharge'))).toBe(
    'Builds up Shock: up to 60 % more damage taken (bosses: up to 15 %).',
  );
  expect(ailmentText(skillAilments('cryo_vent'))).toContain('(bosses: up to 30 %)');
  expect(ailmentText(undefined)).toBe('');
});
