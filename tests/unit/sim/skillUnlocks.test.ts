import { expect, test } from 'vitest';
import { CHASSIS_SKILL_UNLOCKS, resolveSkillEligibilityFromContext } from '../../../src/sim/systems/skills';

const bare = { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null };

test('every chassis skill unlocks exactly at its level and only for its own chassis', () => {
  const profiles = Object.keys(CHASSIS_SKILL_UNLOCKS) as (keyof typeof CHASSIS_SKILL_UNLOCKS)[];
  for (const profile of profiles) {
    for (const grant of CHASSIS_SKILL_UNLOCKS[profile]) {
      const at = (characterLevel: number, chassisProfileId = profile) =>
        resolveSkillEligibilityFromContext(grant.skillId, {
          characterLevel,
          chassisProfileId,
          equipped: bare,
        });
      expect(at(grant.unlockLevel)).toMatchObject({ eligible: true, source: 'chassis' });
      if (grant.unlockLevel > 1) expect(at(grant.unlockLevel - 1).eligible).toBe(false);
      for (const other of profiles) {
        if (CHASSIS_SKILL_UNLOCKS[other].some((g) => g.skillId === grant.skillId)) continue;
        expect(at(30, other).eligible).toBe(false);
      }
    }
  }
});

test('an unknown skill id is locked', () => {
  const r = resolveSkillEligibilityFromContext('no_such_skill', {
    characterLevel: 30,
    chassisProfileId: 'vanguard_breacher',
    equipped: bare,
  });
  expect(r).toMatchObject({ eligible: false, source: 'locked' });
});
