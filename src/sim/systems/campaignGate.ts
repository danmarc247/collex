/**
 * What the outpost gates allow: the way to the next outpost, the Zones of the own Sector, and the finale.
 * The gate panels show the same answers.
 */
import { getSectorModule, getZoneModule } from '../content/registry';
import type { Sim } from '../sim';
import { Run } from '../traits';
import { type FinaleGateCondition, finaleGateMissing } from './finale';
import { enterFinale } from './finaleRuntime';
import {
  ensureSector2State,
  ensureSector3State,
  isOutpost2Open,
  isPostFinaleFreeroam,
  requireSector2Ops,
  requireSector3Ops,
  resolveHubDepth,
} from './flowState';
import { deploySector3Zone } from './flowZone';
import { must } from './internal';
import { deployLateZone } from './lateSectorFlow';
import { lateProgress, lateZone } from './lateSectorProgress';

/** What only the story knows about the way to the finale. */
export interface FinaleStory {
  readonly chapter15Told: boolean;
  readonly knowledge: number;
  readonly chapterTold?: boolean;
  readonly sovereignRisen?: boolean;
  readonly freeRoam?: boolean;
}

/** True when the outpost at this hub depth was reached before, or its Sector is complete and signed. */
export function isOutpostOpen(sim: Sim, depth: number): boolean {
  if (depth <= (sim.world.get(Run)?.outpost ?? 0)) return true;
  if (depth === 1) return isOutpost2Open(sim);
  if (depth === 2)
    return requireSector2Ops().canTravelToHub(ensureSector2State(sim).progress, 'hub_gallery').allowed;
  if (depth === 3)
    return requireSector3Ops().canTravelToHub(ensureSector3State(sim).progress, 'hub_bleach').allowed;
  return depth === 4 && lateProgress(sim, 'sector4').canAccessOutpost5 === true;
}

/** True when `travel_hub` may lead there: an open outpost, or one the player is at or past right now. */
export function mayTravelToHub(sim: Sim, hubId: string): boolean {
  if (hubId === 'projection_sanctuary') return true;
  const depth = resolveHubDepth(hubId, 0);
  if (depth === 0) return false;
  const r = must(sim.world.get(Run));
  if (isOutpostOpen(sim, depth) || (r.scene === 'hub' && r.depth >= depth)) return true;
  if (depth === 1) return r.scene === 'foundry' || Boolean(ensureSector2State(sim).activeZoneId);
  return depth === 2 && Boolean(ensureSector3State(sim).activeZoneId);
}

/** Starts a Zone of Sectors III to V, only from the outpost of its own Sector. */
export function deployZoneFromGate(sim: Sim, zoneId: string): boolean {
  const r = must(sim.world.get(Run));
  const sectorId = getZoneModule(zoneId)?.sectorId ?? '';
  const hub = getSectorModule(sectorId)?.hub;
  if (r.scene !== 'hub' || !hub || resolveHubDepth(hub.id) !== r.depth) return false;
  if (lateZone(zoneId)) return deployLateZone(sim, zoneId).ok;
  return sectorId === 'sector3' && deploySector3Zone(sim, zoneId as 'bloom_gallery').ok;
}

/** What keeps the gate to the finale shut; empty when it is open. */
export function finaleMissing(sim: Sim, story: FinaleStory): FinaleGateCondition[] {
  return finaleGateMissing({
    freeRoam: story.freeRoam === true || isPostFinaleFreeroam(sim),
    level: must(sim.world.get(Run)).level,
    zonesCleared: getSectorModule('sector5')?.getHudSummary(sim).clearedZones ?? [],
    chapter15Told: story.chapter15Told,
    knowledge: story.knowledge,
  });
}

/** Enters the finale from the gate of Outpost V. */
export function deployFinale(sim: Sim, story: FinaleStory): boolean {
  const r = must(sim.world.get(Run));
  if (r.scene !== 'hub' || r.depth !== 4 || r.flow !== 'playing') return false;
  if (finaleMissing(sim, story).length > 0) return false;
  enterFinale(sim, {
    freeRoam: story.freeRoam === true || isPostFinaleFreeroam(sim),
    chapterTold: story.chapterTold === true,
    sovereignRisen: story.sovereignRisen === true,
  });
  return true;
}
