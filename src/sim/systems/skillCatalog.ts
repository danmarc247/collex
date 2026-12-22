/**
 * Pure deterministic 16-skill Active Skills Catalog (`src/sim/systems/skillCatalog.ts`).
 *
 * Zero Three.js, zero DOM, zero unseeded PRNG, zero wall-clock timestamps.
 * All timers, cooldowns, and cadences operate in fixed `1/60 s` simulation steps.
 *
 * The parts are in `skillCatalog/`; this file keeps the import path and the exports.
 */

export { ACTIVE_SKILL_CATALOG, SKILL_CATALOG_BOUNDS } from './skillCatalog/catalog.data';
export {
  ACTIVE_SKILL_ARCHETYPES,
  ACTIVE_SKILL_IDS,
  type ActiveSkillArchetype,
  type ActiveSkillId,
  type AilmentReactionId,
  SKILL_CATEGORIES,
  type SkillAilmentId,
  type SkillCategory,
} from './skillCatalog/ids';
export { getSkillSpec, listSkillsByCategory } from './skillCatalog/lookup';
export {
  type ResolvedSkillEffect,
  resolveSkillEffect,
  type SkillResolutionContext,
} from './skillCatalog/resolveEffect';
export type {
  ActiveSkillSpec,
  AilmentInteractionSpec,
  PaintSynergySpec,
  TacticalEffectKind,
  TacticalEffectSpec,
} from './skillCatalog/spec';
export { type SkillCatalogValidationResult, validateSkillCatalogBounds } from './skillCatalog/validate';
