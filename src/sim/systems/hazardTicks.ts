import type { Level } from '../level';
import { Player } from '../traits';
import { HAZARD } from '../tuning';
import { hurtPlayer } from './combat';
import { must, type SimInternal } from './internal';

interface PendingHazardDamage {
  /** Damage still owed belongs to this level; travel and respawn build a new one. */
  level: Level;
  damage: number;
  steps: number;
}

const pendingByWorld = new WeakMap<object, PendingHazardDamage>();

/**
 * Ground hazards (overheating, pools, vents) hurt a little in every step. `hurtPlayer` rounds each hit up
 * to 1 and shows a flash, so the damage is collected and lands as one hit every `HAZARD.tickSteps`.
 * Steps the player dodges through cost nothing.
 */
export function hazardDamageStep(sim: SimInternal, damage: number, x: number, z: number): void {
  let due = pendingByWorld.get(sim.world);
  if (due?.level !== sim.level) {
    due = { level: sim.level, damage: 0, steps: 0 };
    pendingByWorld.set(sim.world, due);
  }
  const safe = must(must(sim.player).get(Player)).iframes > 0;
  if (!safe) due.damage += damage;
  if (due.damage === 0) return;
  due.steps++;
  if (safe || due.steps < HAZARD.tickSteps) return;
  hurtPlayer(sim, due.damage, x, z, 0, null, { tick: true });
  due.damage = 0;
  due.steps = 0;
}
