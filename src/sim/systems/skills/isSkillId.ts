import type { SkillId } from '../skillIds';
import { SKILL_DEFS } from './definitions.data';

export function isSkillId(id: string): id is SkillId {
  return Object.hasOwn(SKILL_DEFS, id);
}
