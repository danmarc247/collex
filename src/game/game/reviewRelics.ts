/** Review jumps for the four trade-off relics: the relics, a calibrated peer for each, and a group to try them on. */
import { grantWeaponSkills, toughenEnemies } from '../../sim/debugLastingSkills';
import { ailEnemies, ailPlayer, packTradeoffRelics } from '../../sim/debugTradeoffRelics';
import type { EffectId } from '../../sim/items';
import type { SkillId } from '../../sim/systems';
import { noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const WORN: Partial<Record<Review['id'], readonly EffectId[]>> = {
  'relics-return': ['dead_channel', 'fault_memory'],
  'relics-pull': ['negative_space', 'borrowed_skin'],
};
const COMBO_SKILLS: readonly SkillId[] = ['sodium_flare', 'rebar_sweep', 'arc_discharge', 'cryo_vent'];

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareRelicReview(sim: Sim, review: Pick<Review, 'id' | 'seed' | 'level'>): void {
  const worn = WORN[review.id];
  if (!worn) return;
  packTradeoffRelics(sim, review.seed, review.level, worn);
  grantWeaponSkills(sim, COMBO_SKILLS);
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [
      { type: 'clear_enemies' },
      { type: 'god_mode', on: true },
      { type: 'spawn_enemy', kind: 'standin', count: 12, radius: 4 },
      ...COMBO_SKILLS.map((skillId, slot) => ({ type: 'assign_skill' as const, slot, skillId })),
    ],
  });
  toughenEnemies(sim);
  if (worn.includes('fault_memory')) ailEnemies(sim);
  if (worn.includes('borrowed_skin')) ailPlayer(sim);
}
