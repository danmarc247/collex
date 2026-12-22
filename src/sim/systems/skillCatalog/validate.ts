/** Checks the catalog: unique names, four skills per archetype, values within their limits. */

import { ACTIVE_SKILL_CATALOG, SKILL_CATALOG_BOUNDS } from './catalog.data';
import {
  ACTIVE_SKILL_ARCHETYPES,
  type ActiveSkillArchetype,
  SKILL_CATEGORIES,
  type SkillCategory,
} from './ids';
import type { ActiveSkillSpec } from './spec';

export interface SkillCatalogValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

function checkBounds(
  errors: string[],
  skillKey: string,
  field: string,
  value: number,
  bounds: { readonly min: number; readonly max: number },
  integer: boolean,
): void {
  if (!Number.isFinite(value)) {
    errors.push(`${skillKey}.${field} must be a finite number`);
    return;
  }
  if (integer && !Number.isInteger(value)) {
    errors.push(`${skillKey}.${field} must be an integer (got ${value})`);
  }
  if (value < bounds.min || value > bounds.max) {
    errors.push(`${skillKey}.${field} (${value}) out of bounds [${bounds.min}, ${bounds.max}]`);
  }
}

/**
 * Validates structural integrity, archetype balance, uniqueness, and strict numeric bounds
 * across the entire active skills catalog.
 */
export function validateSkillCatalogBounds(
  catalog: Record<string, ActiveSkillSpec> = ACTIVE_SKILL_CATALOG,
): SkillCatalogValidationResult {
  const errors: string[] = [];
  const entries = Object.entries(catalog);

  if (entries.length !== SKILL_CATALOG_BOUNDS.totalSkills) {
    errors.push(`Expected ${SKILL_CATALOG_BOUNDS.totalSkills} skills, found ${entries.length}`);
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const archetypeCounts: Record<ActiveSkillArchetype, number> = {
    space_cc: 0,
    elemental_overdrive: 0,
    mobility_deception: 0,
    telemetry_breaker: 0,
  };
  const categoryCounts: Record<SkillCategory, number> = {
    offensive: 0,
    mobility: 0,
    control: 0,
    defensive: 0,
  };

  for (const [key, spec] of entries) {
    if (spec.id !== key) {
      errors.push(`Catalog key "${key}" does not match spec.id "${spec.id}"`);
    }
    if (seenIds.has(spec.id)) {
      errors.push(`Duplicate skill id: ${spec.id}`);
    }
    seenIds.add(spec.id);

    const normalizedName = spec.name.trim().toLowerCase();
    if (!normalizedName) {
      errors.push(`${key}.name must be non-empty`);
    } else if (seenNames.has(normalizedName)) {
      errors.push(`Duplicate skill name: ${spec.name}`);
    }
    seenNames.add(normalizedName);

    if (!spec.description.trim()) {
      errors.push(`${key}.description must be non-empty`);
    }

    if (ACTIVE_SKILL_ARCHETYPES.includes(spec.archetype)) {
      archetypeCounts[spec.archetype] += 1;
    } else {
      errors.push(`${key}.archetype "${String(spec.archetype)}" is invalid`);
    }

    if (SKILL_CATEGORIES.includes(spec.category)) {
      categoryCounts[spec.category] += 1;
    } else {
      errors.push(`${key}.category "${String(spec.category)}" is invalid`);
    }

    checkBounds(errors, key, 'energyCost', spec.energyCost, SKILL_CATALOG_BOUNDS.energyCost, true);
    checkBounds(errors, key, 'cooldownSteps', spec.cooldownSteps, SKILL_CATALOG_BOUNDS.cooldownSteps, true);
    checkBounds(errors, key, 'maxCharges', spec.maxCharges, SKILL_CATALOG_BOUNDS.maxCharges, true);
    checkBounds(errors, key, 'windupSteps', spec.windupSteps, SKILL_CATALOG_BOUNDS.windupSteps, true);
    checkBounds(errors, key, 'activeSteps', spec.activeSteps, SKILL_CATALOG_BOUNDS.activeSteps, true);
    checkBounds(errors, key, 'recoverySteps', spec.recoverySteps, SKILL_CATALOG_BOUNDS.recoverySteps, true);
    checkBounds(errors, key, 'durationSteps', spec.durationSteps, SKILL_CATALOG_BOUNDS.durationSteps, true);
    checkBounds(errors, key, 'range', spec.range, SKILL_CATALOG_BOUNDS.range, false);
    checkBounds(errors, key, 'radius', spec.radius, SKILL_CATALOG_BOUNDS.radius, false);
    checkBounds(errors, key, 'damageMult', spec.damageMult, SKILL_CATALOG_BOUNDS.damageMult, false);

    if (spec.cooldownSteps <= spec.windupSteps + spec.recoverySteps) {
      errors.push(`${key}.cooldownSteps must exceed windupSteps + recoverySteps`);
    }
    if (typeof spec.dodgeCancelable !== 'boolean') {
      errors.push(`${key}.dodgeCancelable must be boolean`);
    }
    if (!spec.tacticalEffect.tradeOff.trim()) {
      errors.push(`${key}.tacticalEffect.tradeOff must be non-empty`);
    }
  }

  for (const arch of ACTIVE_SKILL_ARCHETYPES) {
    if (archetypeCounts[arch] !== SKILL_CATALOG_BOUNDS.skillsPerArchetype) {
      errors.push(
        `Archetype "${arch}" must have ${SKILL_CATALOG_BOUNDS.skillsPerArchetype} skills, found ${archetypeCounts[arch]}`,
      );
    }
  }

  for (const cat of SKILL_CATEGORIES) {
    if (categoryCounts[cat] < 1) {
      errors.push(`Category "${cat}" must contain at least 1 skill`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
