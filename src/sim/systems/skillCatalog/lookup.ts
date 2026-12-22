/** Finding skills by id, category or archetype. */

import { ACTIVE_SKILL_CATALOG } from './catalog.data';
import { ACTIVE_SKILL_IDS, type ActiveSkillArchetype, type ActiveSkillId, type SkillCategory } from './ids';
import type { ActiveSkillSpec } from './spec';

export function getSkillSpec(id: ActiveSkillId): ActiveSkillSpec;
export function getSkillSpec(id: string): ActiveSkillSpec | undefined;
export function getSkillSpec(id: string): ActiveSkillSpec | undefined {
  if (!Object.hasOwn(ACTIVE_SKILL_CATALOG, id)) {
    return undefined;
  }
  return ACTIVE_SKILL_CATALOG[id as ActiveSkillId];
}

export function listSkillsByCategory(
  categoryOrArchetype: SkillCategory | ActiveSkillArchetype,
): ActiveSkillSpec[] {
  const results: ActiveSkillSpec[] = [];
  for (const id of ACTIVE_SKILL_IDS) {
    const spec = ACTIVE_SKILL_CATALOG[id];
    if (spec.category === categoryOrArchetype || spec.archetype === categoryOrArchetype) {
      results.push(spec);
    }
  }
  return results;
}
