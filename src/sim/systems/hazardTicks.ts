import type { Level } from '../level';
import { HAZARD } from '../tuning';
import { Player } from '../world/traits';
import { hurtPlayer } from './combat';
import { hazardCause } from './damageCause';
import { must, type SimInternal } from './internal';

interface PendingHazardDamage {
  /** Damage still owed belongs to this level; travel and respawn build a new one. */
  level: Level;
  damage: number;
  steps: number;
}

const pendingByWorld = new WeakMap<object, PendingHazardDamage>();

/** Damage of the ground or of a trap; `id` names it in the death recap. False when the hero dodged it. */
export function hazardHit(sim: SimInternal, damage: number, x: number, z: number, id: string): boolean {
  return hurtPlayer(sim, damage, x, z, 0, null, { tick: true, cause: hazardCause(id) });
}

/** What hurts on the ground of Sector II right now, for the death recap. */
function foundryHazard(sim: SimInternal): string {
  const h = sim.act2Hazards;
  return h?.activePoolKinds[0] ?? (h?.overheated ? 'overheating' : 'vent');
}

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
  hazardHit(sim, due.damage, x, z, foundryHazard(sim));
  due.damage = 0;
  due.steps = 0;
}
