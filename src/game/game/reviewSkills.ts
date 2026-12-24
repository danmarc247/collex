/** Review jumps for the skills that act later or for a while, the Prop-Tool and the pole-cannon. */

import { grantWeaponSkills, nearNextPhase, toughenEnemies } from '../../sim/debugLastingSkills';
import { placeSlagBrute } from '../../sim/debugTraits';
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

const REVIEW_BRUTE_LEVEL = 7;

const SAFE: readonly Command[] = [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }];

/** A group with its warnings and a few drops, to judge a floor by. */
const FLOOR_CHECK: readonly Command[] = [
  ...SAFE,
  { type: 'spawn_enemy', kind: 'standin', count: 5, radius: 3 },
  { type: 'spawn_enemy', kind: 'enforcer', count: 2, radius: 4 },
  ...([2, 4, 6] as const).map((tier) => ({ type: 'spawn_item', tier }) as const),
];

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
  'immune-boss': [...SAFE, { type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 5 }],
  'armor-loss': SAFE,
  'map-memory': SAFE,
  'drafting-vellum': FLOOR_CHECK,
  'amber-resin': FLOOR_CHECK,
};

/** One Slag Brute, a boss before its next phase, or enemies that survive a long look. For `skill-kinds` the four new skills lie on keys 1 to 4. */
export function prepareSkillReview(sim: Sim, id: Review['id']): void {
  if (id === 'armor-loss') {
    placeSlagBrute(sim, REVIEW_BRUTE_LEVEL);
    return;
  }
  if (id === 'immune-boss') {
    nearNextPhase(sim);
    return;
  }
  if (!SKILL_REVIEW_FIGHT[id]) return;
  toughenEnemies(sim);
  if (id !== 'skill-kinds') return;
  grantWeaponSkills(sim, LASTING_SKILLS);
  localSession(sim).stepFrame({
    ...noActions(),
    commands: LASTING_SKILLS.map((skillId, slot) => ({ type: 'assign_skill' as const, slot, skillId })),
  });
}
