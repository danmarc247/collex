/** The running Zone of Sectors IV and V, and the floor that is being built for it. One per world. */
import type { Entity } from 'koota';
import type { Sim } from '../world/sim';
import type { LateZone } from './lateSectorProgress';
import type { FloorDifficultyProfile, SectorFloorDescentState } from './sectorFloorDescent';

export interface LateSectorRun {
  readonly zone: LateZone;
  readonly descent: SectorFloorDescentState;
  boss: Entity | null;
}

export interface LateFloorPlan {
  readonly profile: FloorDifficultyProfile;
  readonly level: number;
}

const runs = new WeakMap<object, LateSectorRun>();
const plans = new WeakMap<object, LateFloorPlan>();

export const lateSectorRun = (sim: Sim): LateSectorRun | null => runs.get(sim.world) ?? null;

export function setLateSectorRun(sim: Sim, run: LateSectorRun | null): void {
  if (run) runs.set(sim.world, run);
  else runs.delete(sim.world);
}

/** Set while `enterLevel` builds a floor of a late Zone. */
export const lateFloorPlan = (sim: Sim): LateFloorPlan | null => plans.get(sim.world) ?? null;

export function withLateFloorPlan(sim: Sim, plan: LateFloorPlan, enter: () => void): void {
  plans.set(sim.world, plan);
  try {
    enter();
  } finally {
    plans.delete(sim.world);
  }
}
