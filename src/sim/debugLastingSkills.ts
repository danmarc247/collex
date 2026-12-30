/** Prepares a fight for looking at lasting skills or an immune boss, for the review jumps. */

import { BOSS_PHASE_THRESHOLDS } from './enemies';
import type { SkillId } from './systems';
import type { Sim } from './world/sim';
import { Enemy, Health, Inventory } from './world/traits';

const TOUGH = 4000;

/** Enemies survive a long look, or just as many hits as `hp` holds. */
export function toughenEnemies(sim: Sim, hp = TOUGH): void {
  for (const enemy of [...sim.world.query(Enemy, Health)]) enemy.set(Health, { hp, max: hp });
}

/** The next hit takes the boss into its second phase, which starts with a moment of immunity. */
export function nearNextPhase(sim: Sim): void {
  const boss = sim.world.query(Enemy, Health).find((enemy) => enemy.get(Enemy)?.kind === 'understudy');
  const max = boss?.get(Health)?.max;
  if (!boss || !max) throw Error('Missing review boss');
  boss.set(Health, { hp: Math.floor(max * BOSS_PHASE_THRESHOLDS.phase2MaxRatio) + 1, max });
}

/** The worn weapon grants these skills, so that `assign_skill` accepts them. */
export function grantWeaponSkills(sim: Sim, skills: readonly SkillId[]): void {
  const weapon = sim.world.get(Inventory)?.equipped.weapon;
  if (!weapon) throw Error('Missing review weapon');
  weapon.grantedSkills = [...skills];
}
