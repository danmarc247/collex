/** Values and scale of the radar chart. */

import type { Stats, WeaponClass } from '../../../../sim/items';
import { maxHpFor } from '../../../../sim/systems/rating';
import { PLAYER } from '../../../../sim/tuning';
import { waterfall } from './damageWaterfall';

export const RADAR_AXES = ['HIT', 'CRIT', 'ATK SPD', 'MITIG.', 'HEALTH', 'MOVE'] as const;
export type RadarAxis = (typeof RADAR_AXES)[number];

/** One radar shape: raw values per axis, in RADAR_AXES order. */
export type RadarValues = [number, number, number, number, number, number];

export function radarValues(
  stats: Stats,
  weaponBase: number,
  level: number,
  weaponClass: WeaponClass,
  hasWeapon: boolean,
): RadarValues {
  const wf = waterfall(stats, weaponBase, level, weaponClass, hasWeapon);
  const armor = Math.max(0, stats.armor ?? 0);
  return [
    wf.expected,
    wf.critChance * 100,
    100 + (stats.attackSpeedPct ?? 0),
    (1 - PLAYER.armorScale / (PLAYER.armorScale + armor)) * 100,
    maxHpFor(level, stats.retention ?? 0),
    100 + (stats.moveSpeedPct ?? 0),
  ];
}

/** Lower bound of each axis' outer ring, so a fresh character does not fill the chart. */
const AXIS_FLOOR: RadarValues = [40, 40, 160, 50, 250, 160];

/** Shared per-axis maximum over several shapes, at least the floor, with 10 % headroom. */
export function radarDomain(shapes: readonly RadarValues[]): RadarValues {
  return AXIS_FLOOR.map((floor, i) =>
    Math.max(floor, ...shapes.map((s) => (s[i] ?? 0) * 1.1)),
  ) as RadarValues;
}
