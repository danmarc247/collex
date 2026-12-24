/** Prepares a fight for looking at the lasting skills, for the review jumps. */

import type { SkillId } from './systems';
import type { Sim } from './world/sim';
import { Enemy, Health, Inventory } from './world/traits';

const TOUGH = 4000;

/** Enemies survive a long look. */
export function toughenEnemies(sim: Sim): void {
  for (const enemy of [...sim.world.query(Enemy, Health)]) enemy.set(Health, { hp: TOUGH, max: TOUGH });
}

/** The worn weapon grants these skills, so that `assign_skill` accepts them. */
export function grantWeaponSkills(sim: Sim, skills: readonly SkillId[]): void {
  const weapon = sim.world.get(Inventory)?.equipped.weapon;
  if (!weapon) throw Error('Missing review weapon');
  weapon.grantedSkills = [...skills];
}
