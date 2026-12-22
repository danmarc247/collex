import { describe, expect, it } from 'vitest';
import {
  AFFIX_DEFS,
  AFFIX_IDS,
  ELITE_STAT_MULTIPLIERS,
  ENEMY_ROSTER,
  ENEMY_STAT_BOUNDS,
  resolveAffix,
  SECTOR1_ENEMY_KINDS,
} from '../../../src/sim/enemies/roster';

describe('Sector 01 Enemy Roster & Affixes', () => {
  it('defines five common Sector 01 enemy types with valid bounded stats', () => {
    expect(SECTOR1_ENEMY_KINDS).toEqual(['standin', 'runner', 'drone', 'enforcer', 'heretic']);

    for (const kind of SECTOR1_ENEMY_KINDS) {
      const def = ENEMY_ROSTER[kind];
      expect(def.id).toBe(kind);
      expect(def.hp).toBeGreaterThan(0);
      expect(def.speed).toBeGreaterThan(0);
      expect(def.damage).toBeGreaterThan(0);
      expect(def.attackRange).toBeGreaterThan(0);
      expect(def.attackCooldown).toBeGreaterThan(0);
      expect(def.aggroRadius).toBeGreaterThan(0);
      expect(def.telegraphSteps).toBeGreaterThan(0);
      expect(def.radius).toBeGreaterThan(0);

      expect(def.hp).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minHp);
      expect(def.hp).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxHp);
      expect(def.speed).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minSpeed);
      expect(def.speed).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxSpeed);
      expect(def.damage).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minDamage);
      expect(def.damage).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxDamage);
      expect(def.attackRange).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minRange);
      expect(def.attackRange).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxRange);
      expect(def.attackCooldown).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minCooldown);
      expect(def.attackCooldown).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxCooldown);
      expect(def.aggroRadius).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minAggroRadius);
      expect(def.aggroRadius).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxAggroRadius);

      if (def.role === 'ranged') {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minRangedTelegraphSteps);
      } else {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minTelegraphSteps);
      }
    }
  });

  it('defines rare/elite affixes with expected multipliers and metadata', () => {
    expect(AFFIX_IDS).toContain('thermal_slag');
    expect(AFFIX_IDS).toContain('arc_conductor');
    expect(AFFIX_IDS).toContain('armored_bulwark');
    expect(AFFIX_IDS).toContain('volatile_sump');

    for (const id of AFFIX_IDS) {
      const affix = AFFIX_DEFS[id];
      expect(affix.hpMult).toBe(ELITE_STAT_MULTIPLIERS.hp);
      expect(affix.damageMult).toBe(ELITE_STAT_MULTIPLIERS.damage);
      expect(affix.radiusMult).toBe(ELITE_STAT_MULTIPLIERS.radius);
      expect(affix.rimColor.length).toBeGreaterThan(0);
      expect(affix.icon.length).toBeGreaterThan(0);
      expect(affix.lootTierBonus).toBeGreaterThan(0);
      expect(affix.scripBonus).toBeGreaterThan(0);
    }

    expect(resolveAffix('Thermal Slag')?.id).toBe('thermal_slag');
    expect(resolveAffix('Arc-Charged')?.id).toBe('arc_conductor');
    expect(resolveAffix('Armored Carapace')?.id).toBe('armored_bulwark');
    expect(resolveAffix('volatile_sump')?.name).toBe('Volatile Sump');
  });
});
