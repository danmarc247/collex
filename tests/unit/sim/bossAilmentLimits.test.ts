/** Spec enemy-ailment-combos: ailments and stuns are weaker on bosses. */
import { describe, expect, test } from 'vitest';
import {
  applyEnemyAilmentBuildup,
  enemyActionSpeedMult,
  enemyIncomingDamageMult,
  enemyMoveSpeedMult,
} from '../../../src/sim/systems/ailmentCombos';
import { ailmentText } from '../../../src/sim/systems/ailmentTexts';
import { BOSS_AILMENT_LIMITS } from '../../../src/sim/systems/bossAilmentLimits';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { skillAilments } from '../../../src/sim/systems/playerAilments';
import { Enemy, Health } from '../../../src/sim/traits';
import { ENEMY } from '../../../src/sim/tuning';
import { actions, invulnerable, must, refSim, run, spawn } from './helpers';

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

test('the texts say what bosses do differently', () => {
  expect(ailmentText(skillAilments('arc_discharge'))).toBe(
    'Builds up Shock: up to 60 % more damage taken (bosses: up to 25 %).',
  );
  expect(ailmentText(skillAilments('cryo_vent'))).toContain('(bosses: up to 30 %)');
  expect(ailmentText(undefined)).toBe('');
});
