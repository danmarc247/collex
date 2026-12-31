/**
 * Simulation tuning by area. Times are in steps (60 per second), distances in
 * metres, angles in radians unless the name says otherwise.
 */

export {
  BOSS_ATTACKS,
  CROWD,
  ENEMY,
  ENEMY_STATS,
  type EnemyAttackShape,
  type EnemyStats,
  staggerStepsOf,
} from './enemies';
export { DODGE, PLAYER, STIM, stimDose } from './player';
export {
  CALM_OPENING,
  CAMPAIGN_XP,
  LEVEL_DAMAGE_GROWTH,
  LEVEL_GAP,
  RATING,
  SECTOR1_PACING,
  type Sector1PacingBand,
  type Sector1ZonePacingCurve,
  XP,
} from './progression';
export { RIFLE_STILL } from './rifle';
export {
  SHEARING,
  STATIC_DEBT,
  STROBE,
  UNARMED_DAMAGE_SHARE,
  WEAPONS,
  type WeaponStats,
} from './weapons';
export { BARKS, HAZARD, NAV, PAINT_RULES, PICKUP, PROPS, TRAVEL } from './world';
