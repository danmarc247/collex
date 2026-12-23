import { describe, expect, test } from 'vitest';
import {
  ACT3_AFFIX_DEFS,
  ACT3_AFFIX_STAT_BOUNDS,
  ACT3_ENEMY_ROSTER,
  ACT3_ENEMY_STAT_BOUNDS,
} from '../../../src/sim/enemies/act3GalleryRoster';
import {
  ACT4_AFFIX_DEFS,
  ACT4_AFFIX_STAT_BOUNDS,
  ACT4_ENEMY_ROSTER,
  ACT4_ENEMY_STAT_BOUNDS,
} from '../../../src/sim/enemies/act4BleachRoster';
import {
  ACT5_AFFIX_DEFS,
  ACT5_AFFIX_STAT_BOUNDS,
  ACT5_ENEMY_ROSTER,
  ACT5_ENEMY_STAT_BOUNDS,
} from '../../../src/sim/enemies/act5CollapseRoster';

/** The balance limits of the rosters the live Sectors III to V spawn from. */
const enemies = [
  ...Object.values(ACT3_ENEMY_ROSTER).map((def) => ({ def, bounds: ACT3_ENEMY_STAT_BOUNDS })),
  ...Object.values(ACT4_ENEMY_ROSTER).map((def) => ({ def, bounds: ACT4_ENEMY_STAT_BOUNDS })),
  ...Object.values(ACT5_ENEMY_ROSTER).map((def) => ({ def, bounds: ACT5_ENEMY_STAT_BOUNDS })),
].map((row) => ({ id: row.def.id, ...row }));

const affixes = [
  ...Object.values(ACT3_AFFIX_DEFS).map((def) => ({ def, bounds: ACT3_AFFIX_STAT_BOUNDS })),
  ...Object.values(ACT4_AFFIX_DEFS).map((def) => ({ def, bounds: ACT4_AFFIX_STAT_BOUNDS })),
  ...Object.values(ACT5_AFFIX_DEFS).map((def) => ({ def, bounds: ACT5_AFFIX_STAT_BOUNDS })),
].map((row) => ({ id: row.def.id, ...row }));

function within(value: number, min: number, max: number): void {
  expect(value).toBeGreaterThanOrEqual(min);
  expect(value).toBeLessThanOrEqual(max);
}

describe('late roster limits', () => {
  test.each(enemies)('$id stays inside its stat limits', ({ def, bounds }) => {
    within(def.hp, bounds.minHp, bounds.maxHp);
    within(def.damage, bounds.minDamage, bounds.maxDamage);
    within(def.armor, bounds.minArmor, bounds.maxArmor);
    within(def.speed, bounds.minSpeed, bounds.maxSpeed);
    within(def.radius, bounds.minRadius, bounds.maxRadius);
    within(def.attackRange, bounds.minRange, bounds.maxRange);
    within(def.attackCooldown, bounds.minCooldown, bounds.maxCooldown);
    within(def.aggroRadius, bounds.minAggroRadius, bounds.maxAggroRadius);
    const ranged = def.role === 'ranged';
    within(
      def.telegraphSteps,
      ranged ? bounds.minRangedTelegraphSteps : bounds.minTelegraphSteps,
      bounds.maxTelegraphSteps,
    );
    expect(def.projectileSpeed > 0).toBe(ranged);
    if (ranged) expect(def.keepMax).toBeGreaterThan(def.keepMin);
  });

  test.each(affixes)('$id stays inside its multiplier limits', ({ def, bounds }) => {
    within(def.hpMult, bounds.minHpMult, bounds.maxHpMult);
    within(def.damageMult, bounds.minDamageMult, bounds.maxDamageMult);
    within(def.speedMult, bounds.minSpeedMult, bounds.maxSpeedMult);
  });
});
