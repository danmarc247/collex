/** Offense section: hit, crit, attack speed and damage per second. */

import type { WeaponClass } from '../../../../../sim/items';
import { weaponLevelMult } from '../../../../../sim/sheetNumbers';
import { streakAttackSpeedPct } from '../../../../../sim/systems/player';
import { LEVEL_DAMAGE_GROWTH, PLAYER, UNARMED_DAMAGE_SHARE, WEAPONS } from '../../../../../sim/tuning';
import { waterfall } from '../damageWaterfall';
import { fmt1 } from '../format';
import { STEPS_PER_SECOND } from '../numbers';
import type { CombatStatsInput } from '../skillTypes';
import { buildFormulaEntry } from './formula';
import type { CombatOffenseSummary } from './types';

/** The offense section without its formula texts. */
export type OffenseNumbers = Omit<CombatOffenseSummary, 'formulas'>;

/** Everything about the character that a hit depends on. */
export interface HitSource {
  readonly stats: CombatStatsInput;
  readonly weaponBase: number;
  readonly level: number;
  readonly weaponClass: WeaponClass;
  readonly hasWeapon: boolean;
}

/** Length of the whole three-hit combo in steps; every part of a hit takes at least one step. */
function comboSteps(weaponClass: WeaponClass, attackSpeedMult: number): number {
  const W = WEAPONS[weaponClass];
  let steps = 0;
  for (let k = 0; k < 3; k++) {
    const idx = k as 0 | 1 | 2;
    steps +=
      Math.max(1, Math.round(W.windup[idx] / attackSpeedMult)) +
      Math.max(1, Math.round(W.active[idx] / attackSpeedMult)) +
      Math.max(1, Math.round(W.recover[idx] / attackSpeedMult));
  }
  return steps;
}

export function offenseNumbers(source: HitSource, killStreak: number | undefined): OffenseNumbers {
  const { stats, weaponBase, level, weaponClass, hasWeapon } = source;
  const W = WEAPONS[weaponClass];
  const wf = waterfall(stats, weaponBase, level, weaponClass, hasWeapon);
  const damagePct = stats.damagePct ?? 0;
  const streak = Math.max(0, Math.floor(killStreak ?? 0));
  const attackSpeedPct = stats.attackSpeedPct ?? 0;
  const streakBonusPct = streakAttackSpeedPct(streak);
  const effectiveAttackSpeedPct = attackSpeedPct + streakBonusPct;
  const attackSpeedMult = Math.max(0.1, 1 + effectiveAttackSpeedPct / 100);
  const attackSpeedScalePct = Math.max(10, 100 + effectiveAttackSpeedPct);

  const comboCycleSteps = comboSteps(weaponClass, attackSpeedMult);
  const attacksPerSec = (STEPS_PER_SECOND * 3) / comboCycleSteps;
  const dps = wf.expected * attacksPerSec;
  const comboHits: readonly [number, number, number] = [
    wf.expected * W.mult[0],
    wf.expected * W.mult[1],
    wf.expected * W.mult[2],
  ];
  const avgComboMult = (W.mult[0] + W.mult[1] + W.mult[2]) / 3;
  const comboDps = wf.expected * avgComboMult * attacksPerSec;

  return {
    dps,
    comboDps,
    expectedHit: wf.expected,
    baseHit: wf.hit,
    weaponBase,
    damagePct,
    critChance: wf.critChance,
    critChancePct: wf.critChance * 100,
    critMult: wf.critMult,
    attackSpeedPct,
    streakAttackSpeedPct: streakBonusPct,
    effectiveAttackSpeedPct,
    attackSpeedScalePct,
    attacksPerSec,
    comboCycleSteps,
    comboHits,
    avgComboMult,
    staggerPct: stats.staggerPct ?? 0,
    leechPct: stats.leechPct ?? 0,
    waterfall: wf,
  };
}

export function offenseFormulas(source: HitSource, offense: OffenseNumbers) {
  const { stats, level, weaponClass, hasWeapon } = source;
  const { dps, damagePct, attackSpeedScalePct, attacksPerSec, comboCycleSteps, waterfall: wf } = offense;
  const flatTotal = stats.damage ?? 0;
  const baseDamageUsed =
    flatTotal > 0 ? flatTotal : WEAPONS[weaponClass].baseDamage * (hasWeapon ? 1 : UNARMED_DAMAGE_SHARE);
  const lvlMult = weaponLevelMult(level);
  return {
    dps: buildFormulaEntry(
      'dps',
      'DPS',
      'DPS = Expected Hit × Attacks/s',
      `DPS = ${fmt1(wf.expected)} × ${attacksPerSec.toFixed(2)}/s = ${fmt1(dps)}`,
      fmt1(dps),
    ),
    expectedHit: buildFormulaEntry(
      'expectedHit',
      'Expected Hit',
      'Expected Hit = Hit × (1 + Crit% × (CritMult - 1))',
      `Expected Hit = ${fmt1(wf.hit)} × (1 + ${Math.round(wf.critChance * 100)}% × (${wf.critMult.toFixed(2)} - 1)) = ${fmt1(wf.expected)}`,
      fmt1(wf.expected),
    ),
    baseHit: buildFormulaEntry(
      'baseHit',
      'Hit Damage',
      `Hit = Base × (1 + ${LEVEL_DAMAGE_GROWTH} × (Level - 1)) × (1 + Damage% / 100)`,
      `Hit = ${fmt1(baseDamageUsed)} × ${lvlMult.toFixed(2)} × (1 + ${fmt1(damagePct)}% / 100) = ${fmt1(wf.hit)}`,
      fmt1(wf.hit),
    ),
    critChance: buildFormulaEntry(
      'critChance',
      'Crit Chance',
      `Crit% = clamp(${PLAYER.baseCritPct}% + CritChance%, 0%, 100%)`,
      `Crit% = clamp(${PLAYER.baseCritPct}% + ${fmt1(stats.critPct ?? 0)}%, 0%, 100%) = ${fmt1(wf.critChance * 100)}%`,
      `${fmt1(wf.critChance * 100)}%`,
    ),
    critMult: buildFormulaEntry(
      'critMult',
      'Crit Multiplier',
      `CritMult = ${PLAYER.critMult.toFixed(2)}× + CritDamage% / 100`,
      `CritMult = ${PLAYER.critMult.toFixed(2)}× + ${fmt1(stats.critDamagePct ?? 0)}% / 100 = ${wf.critMult.toFixed(2)}×`,
      `×${wf.critMult.toFixed(2)}`,
    ),
    attackSpeed: buildFormulaEntry(
      'attackSpeed',
      'Attack Speed',
      'Attacks/s = 180 / ComboCycleSteps(AttackSpeed% + Streak%)',
      `Attacks/s = 180 / ${comboCycleSteps} steps (${fmt1(attackSpeedScalePct)}% speed) = ${attacksPerSec.toFixed(2)}/s`,
      `${attacksPerSec.toFixed(2)}/s`,
    ),
  };
}
