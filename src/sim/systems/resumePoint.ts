/**
 * Where a game closed in a campaign Zone goes on: at the start of the floor it was on. The save names the
 * Zone and floor being played; loading turns that into the Zone's floor checkpoint, so both the resume
 * choice and the gate of the outpost lead there.
 */
import { activeSector, getSectorModule, getZoneModule } from '../content/registry';
import type { ResumePoint } from '../content/sectorTravel';
import type { Sim } from '../world/sim';
import { Run } from '../world/traits';

function travelFor(zoneId: string) {
  const zone = getZoneModule(zoneId);
  if (!zone || zone.isBossArena || zone.isPrologue) return;
  return getSectorModule(zone.sectorId)?.travel;
}

type SimWithResume = Sim & { resumePoint?: ResumePoint };

/** The floor being played. None for a dead player, outside campaign Zones and once the Zone is done. */
export function playedFloor(sim: Sim): ResumePoint | undefined {
  if (sim.world.get(Run)?.flow === 'dead') return undefined;
  return activeSector(sim)?.travel?.playedFloor(sim);
}

/** What the title screen may offer: the floor the loaded save was on, until play starts. */
export function offeredResume(sim: Sim): ResumePoint | undefined {
  return (sim as SimWithResume).resumePoint;
}

export function applyResumePoint(sim: Sim, point: ResumePoint | undefined): void {
  const travel = point && travelFor(point.zoneId);
  (sim as SimWithResume).resumePoint = travel ? { ...point } : undefined;
  if (travel) travel.checkpoint(sim, point);
}

/** The player chose the outpost, or play has started: the offer is gone, the checkpoint stays. */
export function dropResume(sim: Sim): void {
  (sim as SimWithResume).resumePoint = undefined;
}

/** Starts the offered floor again from its entrance. False when there is none or its Zone is locked. */
export function resumeFloor(sim: Sim): boolean {
  const point = offeredResume(sim);
  dropResume(sim);
  if (!point) return false;
  return travelFor(point.zoneId)?.deploy(sim, point.zoneId) ?? false;
}
