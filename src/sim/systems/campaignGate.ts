/**
 * What the outpost gates allow: the way to the next outpost, the Zones of the own Sector, and the finale.
 * The gate panels show the same answers.
 */

import {
  activeSector,
  getSectorModule,
  getZoneModule,
  listSectorModules,
  sectorAtDepth,
} from '../content/registry';
import type { DeploymentOptions } from '../content/sectorTravel';
import type { Sim } from '../world/sim';
import { Run } from '../world/traits';
import { isReplayableZone } from './campaignXp';
import { type FinaleGateCondition, finaleGateMissing } from './finale';
import { enterFinale } from './finaleRuntime';
import { isPostFinaleFreeroam, resolveHubDepth } from './flowState';
import { must, type SimInternal } from './internal';
import { inActivePrologue } from './prologueStep';
import { chooseContract } from './replayContracts/begin';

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
  const target = sectorAtDepth(depth);
  if (!target) return false;
  return listSectorModules().some(({ hub }) => {
    const gate = hub.nextSectorGate;
    return gate?.targetHubId === target.hub.id && gate.isUnlocked(sim);
  });
}

/** True when `travel_hub` may lead there: an open outpost, or one the player is at or past right now. */
export function mayTravelToHub(sim: Sim, hubId: string): boolean {
  if (inActivePrologue(sim as SimInternal)) return false;
  if (hubId === 'projection_sanctuary') return true;
  const depth = resolveHubDepth(hubId, 0);
  if (depth === 0) return false;
  const r = must(sim.world.get(Run));
  if (isOutpostOpen(sim, depth) || (r.scene === 'hub' && r.depth >= depth)) return true;
  return (depth === 1 && r.scene === 'foundry') || activeSector(sim)?.hub.id === hubId;
}

/** Start a playable zone using its registered rules. Title and dev entry need no current hub. */
export function deployRegisteredZone(sim: Sim, zoneId: string, options?: DeploymentOptions): boolean {
  const zone = getZoneModule(zoneId);
  if (!zone || zone.isPrologue || zone.isBossArena) return false;
  return getSectorModule(zone.sectorId)?.travel?.deploy(sim, zoneId, options) ?? false;
}

/**
 * Normal commands deploy from the registered home outpost, resuming saved checkpoints. Once the campaign
 * is cleared, every gate leads to every cleared Zone, with an offered contract or as an ordinary replay.
 */
export function deployZoneFromGate(sim: Sim, zoneId: string, contract?: string): boolean {
  const r = must(sim.world.get(Run));
  const zone = getZoneModule(zoneId);
  if (!zone || r.scene !== 'hub' || r.flow !== 'playing') return false;
  if (sectorAtDepth(r.depth)?.id !== zone.sectorId && !isReplayableZone(sim, zoneId)) return false;
  return chooseContract(sim, zoneId, contract) && deployRegisteredZone(sim, zoneId);
}

/** What keeps the gate to the finale shut; empty when it is open. */
export function finaleMissing(sim: Sim, story: FinaleStory): FinaleGateCondition[] {
  return finaleGateMissing({
    freeRoam: isPostFinaleFreeroam(sim) || story.freeRoam === true,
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
  const freeRoam = isPostFinaleFreeroam(sim);
  const missing = finaleGateMissing({
    freeRoam,
    level: r.level,
    zonesCleared: getSectorModule('sector5')?.getHudSummary(sim).clearedZones ?? [],
    chapter15Told: story.chapter15Told,
    knowledge: story.knowledge,
  });
  if (missing.length > 0) return false;
  enterFinale(sim, {
    freeRoam,
    chapterTold: story.chapterTold === true,
    sovereignRisen: story.sovereignRisen === true,
  });
  return true;
}
