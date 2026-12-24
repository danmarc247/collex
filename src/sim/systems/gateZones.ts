/** Zones an outpost offers, in module order. Prologue and finale have separate entry rules. */
import { sectorAtDepth } from '../content/registry';
import type { ZoneStatus } from '../content/sectorTravel';
import type { Sim } from '../world/sim';
import { getCampaignZoneEffectiveLevel } from './flowState';

export interface GateZone extends ZoneStatus {
  readonly id: string;
  readonly label: string;
  readonly level: number;
}

export function gateZones(sim: Sim, hubDepth: number): GateZone[] {
  const sector = sectorAtDepth(hubDepth);
  if (!sector?.travel) return [];
  const { travel } = sector;
  return sector.zones.flatMap((mod) => {
    if (mod.isPrologue || mod.isBossArena) return [];
    const at = travel.status(sim, mod.id);
    if (!at) return [];
    const level = getCampaignZoneEffectiveLevel(sim, mod.targetLevel);
    return [{ id: mod.id, label: mod.displayName ?? mod.id, level, ...at }];
  });
}
