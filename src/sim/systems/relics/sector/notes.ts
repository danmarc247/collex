/**
 * What the combat code reports to the relics of Sectors II to IV. These calls only write down what
 * happened; the effects run at the end of the step, so none can set itself off inside a hit.
 */
import type { Entity } from 'koota';
import { ENEMY_AILMENT_IDS, getEnemyAilmentState } from '../../ailmentCombos';
import type { SimInternal } from '../../internal';
import { sectorRelicRuntime } from './runtime';

/** A strike or a shot of the player landed on an enemy that stood at `at`. */
export function noteWeaponHit(sim: SimInternal, target: Entity, at: { x: number; z: number }): void {
  if (sim.p.effects.size > 0) sectorRelicRuntime(sim).hits.push({ target, x: at.x, z: at.z });
}

/** An attack passed through a dodge. */
export function noteEvaded(sim: SimInternal): void {
  if (sim.p.effects.has('clean_acquittal')) sectorRelicRuntime(sim).evaded = true;
}

/** An enemy is about to become a corpse; its ailments are still known. The first of a step counts. */
export function noteKill(sim: SimInternal, e: Entity, at: { x: number; z: number }): void {
  if (!sim.p.effects.has('overflow_valve')) return;
  const rt = sectorRelicRuntime(sim);
  if (rt.spill || rt.spilledOn.has(e)) return;
  const { slots } = getEnemyAilmentState(sim, e);
  const ids = ENEMY_AILMENT_IDS.filter((id) => slots[id].active);
  if (ids.length > 0) rt.spill = { ids, x: at.x, z: at.z };
}
