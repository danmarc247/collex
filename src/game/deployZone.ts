/** Starts a Zone by its id, whatever Sector it belongs to, and finds the one a plain "deploy" means. */
import type { Sector2ZoneIdContract, Sector3ZoneIdContract } from '../sim/content/contracts';
import { getSectorModule, getZoneModule } from '../sim/content/registry';
import { PROLOGUE_ZONE_ID } from '../sim/level/prologueCorridor';
import type { Sim } from '../sim/sim';
import { deployToSector } from '../sim/step';
import {
  authorizeSector3Outpost3,
  deployLateZone,
  deployPrologueZone0,
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
} from '../sim/systems/flow';
import { gateZones, suggestedZone } from '../sim/systems/gateZones';
import { lateZone } from '../sim/systems/lateSectorProgress';
import { createPrologueState } from '../sim/systems/prologueOnboarding';
import { SECTOR1_ZONE_LABELS, type Sector1ZoneId } from '../sim/systems/sectorProgress';
import { isGalleryZoneId } from '../sim/zones/galleryArena';
import { buildSector1GateState } from './contracts/sector1Gate';

type Deployer = (sim: Sim, id: string, options?: { ignoreZoneLocks?: boolean }) => { readonly ok: boolean };

const DEPLOYERS: Readonly<Record<string, Deployer>> = {
  sector1: (sim, id) => deploySector1Zone(sim, id as Sector1ZoneId),
  sector2: (sim, id) => deploySector2Zone(sim, id as Sector2ZoneIdContract),
  sector3: (sim, id, o) => deploySector3Zone(sim, id as Sector3ZoneIdContract, o),
  sector4: deployLateZone,
  sector5: deployLateZone,
};

/** For example "SECTOR IV // WHITE VOID". */
export function zoneLabel(zoneId: string): string {
  const zone = getZoneModule(zoneId);
  const sector = getSectorModule(zone?.sectorId ?? 'sector1');
  const prefix = sector?.displayName.split('—')[0]?.trim() ?? 'SECTOR I';
  return `${prefix} // ${SECTOR1_ZONE_LABELS[zoneId as Sector1ZoneId] ?? zone?.displayName ?? zoneId.toUpperCase()}`;
}

export function enterZone(sim: Sim, zoneId: string): void {
  const zone = getZoneModule(zoneId);
  if (zone?.onEnter) zone.onEnter(sim);
  else deployZoneById(sim, zoneId);
}

export function deployZoneById(sim: Sim, zoneId: string): boolean {
  const sectorId = getZoneModule(zoneId)?.sectorId ?? 'sector1';
  return DEPLOYERS[sectorId]?.(sim, zoneId).ok ?? false;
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
  const sectorId = getZoneModule(zoneId)?.sectorId ?? '';
  return DEPLOYERS[sectorId]?.(sim, zoneId, { ignoreZoneLocks: true }).ok ?? false;
}

/** What the title's deploy button starts from the outpost at `hubDepth`: the next Zone that is not clear. */
export function nextDeployment(sim: Sim, hubDepth: number): { label: string; deploy(): void } {
  const zoneId =
    hubDepth === 0 ? buildSector1GateState(sim).suggestedZoneId : suggestedZone(gateZones(sim, hubDepth))?.id;
  return {
    label: zoneId ? zoneLabel(zoneId) : 'SECTOR',
    deploy() {
      if (!zoneId || !deployZoneById(sim, zoneId)) {
        deployToSector(sim, hubDepth === 0 ? 'tenement' : 'foundry');
      }
    },
  };
}
