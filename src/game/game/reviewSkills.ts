/** Review jumps for the skills that act later or for a while, the Prop-Tool and the pole-cannon. */

import { grantWeaponSkills, toughenEnemies } from '../../sim/debugLastingSkills';
import type { SkillId } from '../../sim/systems';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const LASTING_SKILLS: readonly SkillId[] = [
  'rail_lock',
  'return_policy',
  'slurry_trench',
  'capacitor_overdrive',
];

const SAFE: readonly Command[] = [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }];

/** Who the player meets, by review. */
export const SKILL_REVIEW_FIGHT: Partial<Record<Review['id'], readonly Command[]>> = {
  'floodlight-strobe': [
    ...SAFE,
    { type: 'spawn_enemy', kind: 'standin', count: 8, radius: 4 },
    { type: 'spawn_enemy', kind: 'enforcer', count: 2, radius: 4 },
  ],
  'skill-kinds': [
    ...SAFE,
    { type: 'spawn_enemy', kind: 'standin', count: 8, radius: 5 },
    { type: 'spawn_enemy', kind: 'drone', count: 3, radius: 7 },
  ],
  'pole-cannon-ring': [...SAFE, { type: 'spawn_enemy', kind: 'standin', count: 10, radius: 3 }],
};

/** Enemies survive a long look, and the four new skills lie on keys 1 to 4. */
export function prepareSkillReview(sim: Sim, id: Review['id']): void {
  if (!SKILL_REVIEW_FIGHT[id]) return;
  toughenEnemies(sim);
  if (id !== 'skill-kinds') return;
  grantWeaponSkills(sim, LASTING_SKILLS);
  localSession(sim).stepFrame({
    ...noActions(),
    commands: LASTING_SKILLS.map((skillId, slot) => ({ type: 'assign_skill' as const, slot, skillId })),
  });
}
