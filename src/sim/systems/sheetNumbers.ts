/**
 * Pure numbers of the stat sheet: weapon damage per hit, crit chance and crit multiplier for an
 * unconditional target. The simulation's combat code and the character screen both call these, so the
 * formulas exist once. Plain data in, numbers out: no world, no `three`, no DOM.
 */
import { linear } from '../core';
import type { Stats, WeaponClass } from '../items';
import { LEVEL_DAMAGE_GROWTH, PLAYER, UNARMED_DAMAGE_SHARE, WEAPONS } from '../tuning';

/** Character-level multiplier for weapon damage. */
export const weaponLevelMult = (level: number): number => linear(1, LEVEL_DAMAGE_GROWTH, level - 1);

/** Damage of one weapon hit before combo multipliers, for a sheet, character level and weapon class. */
export function sheetWeaponDamage(
  stats: Stats,
  level: number,
  weaponClass: WeaponClass,
  hasWeapon: boolean,
): number {
  const W = WEAPONS[weaponClass];
  const flat = stats.damage ?? 0;
  const base = flat > 0 ? flat : W.baseDamage * (hasWeapon ? 1 : UNARMED_DAMAGE_SHARE);
  return base * weaponLevelMult(level) * (1 + (stats.damagePct ?? 0) / 100);
}

/** Crit chance (0..1, clamped) of a sheet; `extraPct` adds conditional percentage points. */
export function sheetCritChance(stats: Stats, extraPct = 0): number {
  return Math.min(1, Math.max(0, (PLAYER.baseCritPct + (stats.critPct ?? 0) + extraPct) / 100));
}

/** Crit multiplier of a sheet; `extraPct` adds conditional crit-damage percentage points. */
export function sheetCritMult(stats: Stats, extraPct = 0): number {
  return PLAYER.critMult + ((stats.critDamagePct ?? 0) + extraPct) / 100;
}

/** Length of one attack phase in steps at an attack speed bonus in percent. */
export const attackPhaseSteps = (baseSteps: number, speedPct: number): number =>
  Math.max(1, Math.round(baseSteps / (1 + speedPct / 100)));

/** Cooldown of a skill in steps with the cooldown recovery of a sheet; at most 80 % shorter. */
export const skillCooldownSteps = (stats: Stats, baseSteps: number): number =>
  Math.max(1, Math.round(baseSteps * Math.max(0.2, 1 - (stats.cooldownPct ?? 0) / 100)));
