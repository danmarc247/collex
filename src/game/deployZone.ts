/** Starts a Zone by its id, whatever Sector it belongs to, and finds the one a plain "deploy" means. */
import { getSectorModule, getZoneModule } from '../sim/content/registry';
import { deployToSector } from '../sim/deploy';
import { PROLOGUE_ZONE_ID } from '../sim/level/prologueCorridor';
import type { Sim } from '../sim/sim';
import { authorizeSector3Outpost3, deployPrologueZone0, deployRegisteredZone } from '../sim/systems/flow';
import { gateZones, suggestedZone } from '../sim/systems/gateZones';
import { lateZone } from '../sim/systems/lateSectorProgress';
import { createPrologueState } from '../sim/systems/prologueOnboarding';
import { isGalleryZoneId } from '../sim/zones/galleryArena';

/** For example "SECTOR IV // WHITE VOID". */
export function zoneLabel(zoneId: string): string {
  const zone = getZoneModule(zoneId);
  const sector = getSectorModule(zone?.sectorId ?? 'sector1');
  const prefix = sector?.displayName.split('—')[0]?.trim() ?? 'SECTOR I';
  return `${prefix} // ${zone?.displayName ?? zoneId.toUpperCase()}`;
}

export function enterZone(sim: Sim, zoneId: string): void {
  const zone = getZoneModule(zoneId);
  if (zone?.onEnter) zone.onEnter(sim);
  else deployZoneById(sim, zoneId);
}

export function deployZoneById(sim: Sim, zoneId: string): boolean {
  return deployRegisteredZone(sim, zoneId);
}

/** Dev and test builds: `?zone=` starts a Zone of Sectors III to V past every lock. False for any other id. */
export function jumpToZone(sim: Sim, zoneId: string | null | undefined): boolean {
  if (zoneId === PROLOGUE_ZONE_ID) {
    deployPrologueZone0(sim);
    return true;
  }
  if (!zoneId || !(isGalleryZoneId(zoneId) || lateZone(zoneId))) return false;
  // A player this far in is past the tutorial, so a fresh save must not start it here.
  sim.prologue = createPrologueState({ skipPrologue: true });
  if (isGalleryZoneId(zoneId)) authorizeSector3Outpost3(sim);
  return deployRegisteredZone(sim, zoneId, { ignoreZoneLocks: true });
}

/** What the title's deploy button starts from the outpost at `hubDepth`: the next Zone that is not clear. */
export function nextDeployment(sim: Sim, hubDepth: number): { label: string; deploy(): void } {
  const zoneId =
    suggestedZone(gateZones(sim, hubDepth))?.id ?? (hubDepth === 0 ? 'corroded_noir' : undefined);
  return {
    label: zoneId ? zoneLabel(zoneId) : 'SECTOR',
    deploy() {
      if (!zoneId || !deployZoneById(sim, zoneId)) {
        deployToSector(sim, hubDepth === 0 ? 'tenement' : 'foundry');
      }
    },
  };
}
