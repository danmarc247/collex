/** The Zones an outpost gate offers, in one shape for Sectors II to V. */
import { getSectorModule } from '../content/registry';
import type { Sim } from '../sim';
import {
  ensureSector2State,
  ensureSector3State,
  getCampaignZoneEffectiveLevel,
  requireSector2Ops,
  requireSector3Ops,
} from './flowState';
import {
  isLateZoneOpen,
  type LateSectorId,
  lateNextFloor,
  lateProgress,
  lateZone,
} from './lateSectorProgress';
import type { ZoneClearanceStatus } from './sectorProgress';

export interface GateZone {
  readonly id: string;
  readonly label: string;
  /** Level of its enemies on the next run. */
  readonly level: number;
  readonly floors: number;
  readonly status: ZoneClearanceStatus;
  readonly unlocked: boolean;
  /** Floor the next deployment starts on. */
  readonly nextFloor: number;
}

type ZoneRun = Pick<GateZone, 'floors' | 'status' | 'unlocked' | 'nextFloor'>;

function zoneRun(sim: Sim, sectorId: string, id: string): ZoneRun | null {
  if (sectorId === 'sector2') {
    const ops = requireSector2Ops();
    const p = ensureSector2State(sim).progress;
    const zoneId = id as Parameters<typeof ops.getZoneSpec>[0];
    return {
      floors: ops.getZoneSpec(zoneId).floors,
      status: p.zones[zoneId].status,
      unlocked: ops.isZoneUnlocked(p, zoneId),
      nextFloor: ops.getFloorCheckpoint(p, zoneId),
    };
  }
  if (sectorId === 'sector3') {
    const ops = requireSector3Ops();
    const p = ensureSector3State(sim).progress;
    const zoneId = id as Parameters<typeof ops.getZoneSpec>[0];
    return {
      floors: ops.getZoneSpec(zoneId).floors,
      status: p.zones[zoneId].status,
      unlocked: ops.isZoneUnlocked(p, zoneId),
      nextFloor: ops.getFloorCheckpoint(p, zoneId),
    };
  }
  const z = lateZone(id);
  if (!z) return null;
  const p = lateProgress(sim, sectorId as LateSectorId);
  return {
    floors: z.floors,
    status: p.zones[id]?.status ?? 'uncleared',
    unlocked: isLateZoneOpen(p, z),
    nextFloor: lateNextFloor(p, z),
  };
}

/** The Zones of the outpost at hub depth 1 to 4, in the order they open. The finale is not one of them. */
export function gateZones(sim: Sim, hubDepth: number): GateZone[] {
  const sectorId = `sector${hubDepth + 1}`;
  return (getSectorModule(sectorId)?.zones ?? []).flatMap((mod) => {
    const at = zoneRun(sim, sectorId, mod.id);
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
