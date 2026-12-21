/** All active skills in id order, and the limits their values have to keep. */

import { ELEMENTAL_OVERDRIVE_SKILLS } from './elementalOverdrive.data';
import type { ActiveSkillId } from './ids';
import { MOBILITY_DECEPTION_SKILLS } from './mobilityDeception.data';
import { SPACE_CC_SKILLS } from './spaceCc.data';
import type { ActiveSkillSpec } from './spec';
import { TELEMETRY_BREAKER_SKILLS } from './telemetryBreaker.data';

export const SKILL_CATALOG_BOUNDS = {
  totalSkills: 16,
  skillsPerArchetype: 4,
  energyCost: { min: 0, max: 100 },
  cooldownSteps: { min: 60, max: 1800 },
  maxCharges: { min: 1, max: 4 },
  windupSteps: { min: 1, max: 60 },
  activeSteps: { min: 1, max: 600 },
  recoverySteps: { min: 1, max: 60 },
  durationSteps: { min: 1, max: 600 },
  range: { min: 0, max: 20 },
  radius: { min: 0, max: 15 },
  damageMult: { min: 0, max: 5 },
} as const;

export const ACTIVE_SKILL_CATALOG: Record<ActiveSkillId, ActiveSkillSpec> = {
  ...SPACE_CC_SKILLS,
  ...ELEMENTAL_OVERDRIVE_SKILLS,
  ...MOBILITY_DECEPTION_SKILLS,
  ...TELEMETRY_BREAKER_SKILLS,
};
