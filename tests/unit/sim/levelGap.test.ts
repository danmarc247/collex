/** Spec: level-gap. Enemies far above the character are hard to hurt and hit hard. */
import { describe, expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { applyElementalDamage } from '../../../src/sim/systems/ailmentCombos/damage';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import { getEnemyLiveState, setEnemyLiveState } from '../../../src/sim/systems/combat/enemyState';
import { computeLevelDeltaCombatModifiers } from '../../../src/sim/systems/enemyLevelScaling';
import { gapDamageDealt, gapDamageTaken, gapLevelOf } from '../../../src/sim/systems/levelGap';
import { Health, Run } from '../../../src/sim/traits';
import { LEVEL_GAP } from '../../../src/sim/tuning';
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
