/** Spec: level-gap. Enemies far above the character are hard to hurt and hit hard. */
import { describe, expect, test } from 'vitest';
import { computeLevelDeltaCombatModifiers } from '../../../src/sim/enemies/enemyLevelScaling';
import { step } from '../../../src/sim/step';
import { applyElementalDamage } from '../../../src/sim/systems/ailmentCombos/damage';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import { getEnemyLiveState, setEnemyLiveState } from '../../../src/sim/systems/combat/enemyState';
import { HIT_LIMITS } from '../../../src/sim/systems/hitLimits';
import {
  gapDamageDealt,
  gapDamageTaken,
  gapLevelOf,
  gapXpShare,
  warnStepsAgainst,
} from '../../../src/sim/systems/levelGap';
import { killXp } from '../../../src/sim/systems/rating';
import { LEVEL_GAP } from '../../../src/sim/tuning';
import { Health, Run } from '../../../src/sim/world/traits';
import { actions, must, refSim, runState, spawn } from './helpers';

const LEVEL = 10;
const FULL_HEALTH = 100_000;

function fight(kind: 'standin' | 'understudy', enemyLevel: number) {
  const sim = refSim(7);
  sim.world.set(Run, { ...runState(sim), level: LEVEL });
  const enemy = spawn(sim, kind, 12, 16, { elite: false });
  step(sim, actions());
  const live = must(getEnemyLiveState(sim.world, enemy));
  setEnemyLiveState(sim.world, enemy, { ...live, spawnLevel: enemyLevel, affixArmorBonus: 0 });
  enemy.set(Health, { hp: FULL_HEALTH, max: FULL_HEALTH });
  const pe = must(sim.player);
  pe.set(Health, { hp: FULL_HEALTH, max: FULL_HEALTH });
  return { sim, enemy, pe };
}

const HIT = { crit: false, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 };

/** Damage dealt with the older, gentle level rule taken out: only the gap is left. */
function dealt(kind: 'standin' | 'understudy', enemyLevel: number): number {
  const { sim, enemy } = fight(kind, enemyLevel);
  return (
    damageEnemy(sim, enemy, 1000, HIT) / computeLevelDeltaCombatModifiers(enemyLevel, LEVEL).damageTakenMult
  );
}

function taken(enemyLevel: number, kind: 'standin' | 'understudy' = 'standin'): number {
  const { sim, enemy, pe } = fight(kind, enemyLevel);
  hurtPlayer(sim, 100, 0, 0, 0, enemy);
  return FULL_HEALTH - must(pe.get(Health)).hp;
}

describe('level gap', () => {
  test('nothing changes up to 2 levels above and below the character', () => {
    for (const gap of [-20, -3, 0, 1, 2]) {
      expect(gapDamageDealt(gap)).toBe(1);
      expect(gapDamageTaken(gap)).toBe(1);
    }
  });

  test('every further level is worse until the table ends', () => {
    LEVEL_GAP.dealt.forEach((share, i) => {
      expect(gapDamageDealt(LEVEL_GAP.from + i)).toBe(share);
      expect(share).toBeLessThan(gapDamageDealt(LEVEL_GAP.from + i - 1));
    });
    LEVEL_GAP.taken.forEach((mult, i) => {
      expect(gapDamageTaken(LEVEL_GAP.from + i)).toBe(mult);
      expect(mult).toBeGreaterThan(gapDamageTaken(LEVEL_GAP.from + i - 1));
    });
    expect(gapDamageDealt(30)).toBe(LEVEL_GAP.dealt.at(-1));
    expect(gapDamageTaken(30)).toBe(LEVEL_GAP.taken.at(-1));
  });

  test.each([3, 4, 5, 6])('hits on and by an enemy %i levels above', (gap) => {
    expect(dealt('standin', LEVEL + gap) / dealt('standin', LEVEL)).toBeCloseTo(gapDamageDealt(gap), 2);
    expect(taken(LEVEL + gap) / taken(LEVEL)).toBeCloseTo(gapDamageTaken(gap), 1);
  });

  test('burn and other elemental damage shrinks the same way', () => {
    const { sim, enemy } = fight('standin', LEVEL + 5);
    expect(applyElementalDamage(sim, enemy, 100)).toBeCloseTo(100 * gapDamageDealt(5), 2);
  });

  test('a boss counts with the level of its Zone', () => {
    const { sim, enemy } = fight('understudy', LEVEL + 3);
    expect(gapLevelOf(sim, enemy)).toBe(LEVEL);
    expect(dealt('understudy', LEVEL + 3) / dealt('understudy', LEVEL)).toBeCloseTo(1, 2);
    expect(taken(LEVEL + 3, 'understudy')).toBeCloseTo(taken(LEVEL + 2, 'understudy'), 5);
    expect(dealt('understudy', LEVEL + 8) / dealt('understudy', LEVEL)).toBeCloseTo(gapDamageDealt(5), 2);
  });

  test('bolts carry the gap level of the enemy that fired them', () => {
    const hurt = (gapLevel: number) => {
      const { sim, pe } = fight('standin', LEVEL);
      hurtPlayer(sim, 100, 0, 0, 0, null, { attackerLevel: LEVEL + 5, gapLevel });
      return FULL_HEALTH - must(pe.get(Health)).hp;
    };
    expect(hurt(LEVEL + 5) / hurt(LEVEL + 2)).toBeCloseTo(gapDamageTaken(5), 1);
  });
});

describe('warning of hits the gap makes heavy', () => {
  // A level 10 character has 208 health, so a hit above 16.6 is heavy.
  const warn = (enemyLevel: number, damage: number, kind: 'standin' | 'understudy' = 'standin') => {
    const { sim, enemy } = fight(kind, enemyLevel);
    return warnStepsAgainst(sim, enemy, damage, enemyLevel);
  };

  test('A light attack made heavy warns longer', () => {
    expect(warn(LEVEL + 3, 10)).toBe(HIT_LIMITS.heavyWarnSteps);
    expect(warn(LEVEL + 6, 4)).toBe(HIT_LIMITS.heavyWarnSteps);
  });

  test('a hit that stays light, a small gap and a boss of an equal Zone keep the short warning', () => {
    expect(warn(LEVEL + 3, 9)).toBe(HIT_LIMITS.lightWarnSteps);
    expect(warn(LEVEL + 2, 17)).toBe(HIT_LIMITS.lightWarnSteps);
    expect(warn(LEVEL + 3, 17, 'understudy')).toBe(HIT_LIMITS.lightWarnSteps);
  });
});

describe('XP for enemies far above', () => {
  /** XP of one kill without the older level rule: only the gap is left. */
  const xp = (enemyLevel: number, kind: 'standin' | 'understudy' = 'standin') => {
    const { sim, enemy } = fight(kind, enemyLevel);
    enemy.set(Health, { hp: 1, max: FULL_HEALTH });
    sim.world.set(Run, { ...runState(sim), xpNext: 1e9 }); // no level-up in between
    const before = runState(sim).xp;
    damageEnemy(sim, enemy, FULL_HEALTH, HIT);
    expect(runState(sim).level).toBe(LEVEL);
    const base = killXp(enemyLevel, false, kind === 'understudy');
    return (runState(sim).xp - before) / base / computeLevelDeltaCombatModifiers(enemyLevel, LEVEL).xpMult;
  };

  // Scenario: Kill far above the character
  test('A kill far above pays less', () => {
    LEVEL_GAP.xp.forEach((share, i) => {
      expect(gapXpShare(LEVEL_GAP.from + i)).toBe(share);
    });
    expect(gapXpShare(20)).toBe(LEVEL_GAP.xp.at(-1));
    expect(xp(LEVEL + 3)).toBeCloseTo(0.4, 2);
    expect(xp(LEVEL + 5)).toBeCloseTo(0.1, 2);
  });

  test('up to 2 levels above and the boss of an equal Zone pay in full', () => {
    expect(gapXpShare(2)).toBe(1);
    expect(xp(LEVEL + 2)).toBeCloseTo(1, 2);
    expect(xp(LEVEL + 3, 'understudy')).toBeCloseTo(1, 2);
  });
});
