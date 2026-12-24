/**
 * Pure deterministic Environmental Traps & Destructible Cover System (`src/sim/systems/trapsAndDestructibles.ts`).
 *
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG).
 * All timers, fuses, cooldowns, and hazard cadences advance in fixed `1/60 s` steps (`60` steps = `1 s`).
 *
 * Covers:
 * - Explosive slag canisters (radial fire AoE, burn buildup, a separate warning fuse for each chained blast).
 * - Live coolant conduits & coolant pools (breach -> freezing vapor zone, 40% slow, cold/freeze buildup).
 * - Pressure vents / steam valves (periodic cadence, LoS-blocked linear blast, stagger, knockback, obscuration).
 * - Arc pylons / tripwire arc beacons (corridor beam crossing detection, instant shock, chained lightning arcs).
 * - Destructible cover objects (tiered HP across 5 sectors, shatter threshold, collision & LoS blocking,
 *   deterministic debris dispersal vectors, paint drop & loot drop events, high-caliber bullet penetration).
 */

export { pointToSegmentDistSq } from '../math/segments';
export {
  circleCollidesWithCoverOrWall,
  computeRayDistance,
  hasLineOfSight,
  isPointObscuredBySteam,
  moveTrapUnit,
} from './traps/collision';
export { damageCoolantConduit, damageSlagCanister, detonateSlagCanister } from './traps/containers';
export { type DamageCoverResult, damageCover } from './traps/cover';
export {
  addArcPylon,
  addCoolantConduit,
  addCoolantPool,
  addDestructibleCover,
  addPressureVent,
  addSlagCanister,
  addTrapUnit,
  createTrapSimState,
} from './traps/create';
export {
  rayAabbIntersect,
  rayCircleIntersect,
  segmentsIntersect,
} from './traps/geometry';
export {
  type ProjectileShotInput,
  type ProjectileShotResult,
  resolveProjectileShot,
} from './traps/projectiles';
export { stepManyTraps, stepTrapsAndDestructibles } from './traps/step';
export {
  COVER_TIER_SPECS,
  COVER_TIERS,
  type CoverIntegrity,
  type CoverLootTable,
  type CoverTier,
  type CoverTierSpec,
  HAZARD_TUNING,
  SECTOR_HAZARD_SCALES,
  SECTOR_NUMBERS,
  type SectorHazardScale,
  type SectorNumber,
} from './traps/tuning.data';
export type {
  ArcChainTarget,
  ArcPylon,
  CoolantConduit,
  CoolantPool,
  DebrisPiece,
  DestructibleCover,
  PressureVent,
  SlagCanister,
  TrapLootEntry,
  TrapSimEvent,
  TrapSimState,
  TrapUnit,
  WallBox,
} from './traps/types';
