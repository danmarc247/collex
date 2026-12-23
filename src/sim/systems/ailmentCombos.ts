export { applyEnemyAilmentBuildup, applyEnemyImpact } from './ailmentCombos/buildup';
export { VolatileSlagCloud } from './ailmentCombos/cloud';
export { type AilmentCombatHooks, registerAilmentCombatHooks } from './ailmentCombos/damage';
export {
  AILMENT_COMBO_UNLOCK_LEVEL,
  COMBO_DETONATION_DEFS,
  ENEMY_AILMENT_DEFS,
  ENEMY_AILMENT_RESIST_BOUNDS,
  SHATTER_IMPACT_THRESHOLD,
} from './ailmentCombos/definitions.data';
export { enemyActionSpeedMult, enemyIncomingDamageMult, enemyMoveSpeedMult } from './ailmentCombos/modifiers';
export {
  getVolatileSlagClouds,
  readEnemyAilmentBits,
  summarizeEnemyAilments,
} from './ailmentCombos/snapshot';
export { getEnemyAilmentState, resetEnemyAilments, setEnemyAilmentResists } from './ailmentCombos/state';
export { enemyAilmentStep } from './ailmentCombos/step';
export {
  type ApplyEnemyAilmentResult,
  COMBO_DETONATION_IDS,
  type ComboDetonationDef,
  type ComboDetonationId,
  type ComboDetonationResult,
  type ComboTriggerKind,
  ENEMY_AILMENT_IDS,
  type EnemyAilmentDef,
  type EnemyAilmentId,
  type EnemyAilmentRecord,
  type EnemyAilmentSimEvent,
  type EnemyAilmentSlot,
  type EnemyAilmentSnapshotEntry,
  type EnemyAilmentsSnapshot,
  type VolatileSlagCloudSnapshot,
} from './ailmentCombos/types';
export { areAilmentCombosUnlocked } from './ailmentCombos/unlock';
export type { ApplyEnemyAilmentOptions } from './ailmentOptions';
