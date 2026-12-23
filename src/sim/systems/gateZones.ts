/** Zones an outpost offers, in module order. Prologue and finale have separate entry rules. */
import { sectorAtDepth } from '../content/registry';
import type { ZoneStatus } from '../content/sectorTravel';
import type { Sim } from '../sim';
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

/** The Zone a plain "deploy" starts: the first open one that is not cleared, else the last open one. */
export function suggestedZone<Z extends Pick<GateZone, 'unlocked' | 'status'>>(
  zones: readonly Z[],
): Z | undefined {
  const open = zones.filter((z) => z.unlocked);
  return open.find((z) => z.status !== 'cleared') ?? open.at(-1);
}
