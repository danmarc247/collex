/**
 * Pure maths of the character screen: damage waterfall, radar axes, swap deltas, affix ranges and XP
 * progress. Every game number comes from the simulation's own exported functions and constants; this
 * file only arranges them for drawing. No DOM, no D3, no state.
 *
 * The parts are in `characterMath/`; this file keeps the import path and the exports.
 */

export { type AffixRange, affixRange } from './characterMath/affixRange';
export {
  CHASSIS_PROFILE_LABELS,
  type CharacterInfo,
  type ChassisProfileId,
  DEFAULT_CHARACTER,
  formatChassisProfileLabel,
} from './characterMath/chassis';
export { buildCombatProfileViewModel } from './characterMath/combatProfile';
export {
  critOf,
  type Segment,
  type SegmentKey,
  simWeaponDamage,
  type Waterfall,
  waterfall,
  weaponBaseDamage,
} from './characterMath/damageWaterfall';
export {
  type Equipped,
  type StatDelta,
  sheetDeltas,
  slotOf,
  swapDeltas,
  swapped,
} from './characterMath/equipping';
export { fmt1, fmtSigned1 } from './characterMath/format';
export { levelLabel, type XpProgress, xpProgress } from './characterMath/levelProgress';
export type {
  AilmentMasteryEntry,
  AilmentMasterySummary,
  AilmentSynergySummary,
  CombatFormulaEntry,
  CombatFormulaKey,
  CombatMobilitySummary,
  CombatOffenseSummary,
  CombatPassivesSummary,
  CombatProfileInput,
  CombatProfileViewModel,
  CombatSurvivalSummary,
  ResistanceSummary,
  SurvivalPassiveSummary,
} from './characterMath/profile/types';
export {
  RADAR_AXES,
  type RadarAxis,
  type RadarValues,
  radarDomain,
  radarValues,
} from './characterMath/radarValues';
export { resolveGrantedSkillPreview } from './characterMath/skillPreview';
export type {
  CombatStatsInput,
  EquippedOrSkillMap,
  GrantedSkillBadge,
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewTuple,
  SkillEquipItemLike,
} from './characterMath/skillTypes';
