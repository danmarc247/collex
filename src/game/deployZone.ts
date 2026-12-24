/** Starts a Zone by its id, whatever Sector it belongs to. */
import { getSectorModule, getZoneModule } from '../sim/content/registry';
import { PROLOGUE_ZONE_ID } from '../sim/level';
import {
  authorizeSector3Outpost3,
  createPrologueState,
  deployPrologueZone0,
  deployRegisteredZone,
  isGalleryZoneId,
  lateZone,
} from '../sim/systems';
import type { Sim } from '../sim/world/sim';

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
