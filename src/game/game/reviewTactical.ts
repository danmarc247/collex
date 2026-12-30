/** Review jumps for the elite windup, the flinch of a pack and the precise dodge. */
import { grantWeaponSkills, toughenEnemies } from '../../sim/debugLastingSkills';
import type { SkillId } from '../../sim/systems';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

/** Burn, poison, shock and cold, on keys 1 to 4. */
const ELEMENTS: readonly SkillId[] = ['sodium_flare', 'rebar_sweep', 'arc_discharge', 'cryo_vent'];

const ELITES: readonly Command[] = [
  { type: 'spawn_enemy', kind: 'enforcer', count: 1, radius: 4, elite: true },
  { type: 'spawn_enemy', kind: 'standin', count: 1, radius: 4, elite: true },
];
const SAFE: Command = { type: 'god_mode', on: true };

const GROUPS: Partial<Record<Review['id'], readonly Command[]>> = {
  'elite-windup': [SAFE, ...ELITES],
  'pack-flinch': [SAFE, { type: 'spawn_enemy', kind: 'standin', count: 10, radius: 3 }],
  // Not safe: god mode refills the energy that the dodge would give back.
  'precise-dodge': ELITES,
};

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareTacticalReview(sim: Sim, id: Review['id']): void {
  const group = GROUPS[id];
  if (!group) return;
  localSession(sim).stepFrame({ ...noActions(), commands: [{ type: 'clear_enemies' }, ...group] });
  toughenEnemies(sim);
  if (id !== 'pack-flinch') return;
  grantWeaponSkills(sim, ELEMENTS);
  localSession(sim).stepFrame({
    ...noActions(),
    commands: ELEMENTS.map((skillId, slot) => ({ type: 'assign_skill' as const, slot, skillId })),
  });
}
