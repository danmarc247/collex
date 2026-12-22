/** Sector I in a save: a short form, because the live state repeats itself. */
import {
  createSectorProgressState,
  type Outpost2GateState as ProgressGateState,
  SECTOR1_ZONE_IDS,
  SectorProgressSchema,
  type SectorProgressState,
} from '../systems/sectorProgress';
import type { SectorProgressSave } from './types';

export function createDefaultSectorProgressSave(): SectorProgressSave {
  return {
    clearedZones: [],
    floorCheckpoints: {},
    outpost2GateState: 'locked_zones',
    krollTransitAuthorized: false,
    telemetrySealSigned: false,
  };
}

/** Converts a runtime `SectorProgressState` into compact persisted `SectorProgressSave` JSON. */
export function sectorProgressToSave(state: SectorProgressState): SectorProgressSave {
  const clearedZones: string[] = [];
  for (const zoneId of SECTOR1_ZONE_IDS) {
    if (state.zones[zoneId].status === 'cleared') {
      clearedZones.push(zoneId);
    }
  }
  const floorCheckpoints: Record<string, number> = {};
  for (const zoneId of SECTOR1_ZONE_IDS) {
    const cp = state.floorCheckpoints[zoneId];
    if (cp !== undefined) {
      floorCheckpoints[zoneId] = cp;
    }
  }
  return {
    clearedZones,
    floorCheckpoints,
    outpost2GateState: state.outpost2GateState,
    krollTransitAuthorized: state.krollTransitAuthorized,
    telemetrySealSigned: state.telemetrySealSigned,
  };
}

/** Hydrates a runtime `SectorProgressState` from compact or full early-dev save payloads. */
export function sectorProgressFromSave(
  saved: Partial<SectorProgressSave> | SectorProgressState | undefined,
): SectorProgressState {
  if (!saved) return createSectorProgressState();
  if ('zones' in saved && typeof saved.zones === 'object' && saved.zones !== null) {
    const parsed = SectorProgressSchema.safeParse(saved);
    return parsed.success ? parsed.data : createSectorProgressState();
  }
  const compact = saved as Partial<SectorProgressSave>;
  const clearedSet = new Set(compact.clearedZones ?? []);
  const zones: Record<
    string,
    { status: 'cleared' | 'uncleared'; bossDefeated: boolean; mapEmptied: boolean }
  > = {};
  for (const zoneId of SECTOR1_ZONE_IDS) {
    const cleared = clearedSet.has(zoneId);
    zones[zoneId] = {
      status: cleared ? 'cleared' : 'uncleared',
      bossDefeated: cleared,
      mapEmptied: cleared,
    };
  }
  const allCleared = SECTOR1_ZONE_IDS.every((id) => clearedSet.has(id));
  const legacyAuthorized =
    allCleared &&
    compact.outpost2GateState === 'authorized_open' &&
    compact.krollTransitAuthorized === undefined &&
    compact.telemetrySealSigned === undefined;
  const parsed = SectorProgressSchema.safeParse({
    zones,
    outpost2GateState: compact.outpost2GateState as ProgressGateState | undefined,
    krollTransitAuthorized: legacyAuthorized ? true : compact.krollTransitAuthorized,
    telemetrySealSigned: legacyAuthorized ? true : compact.telemetrySealSigned,
    floorCheckpoints: compact.floorCheckpoints ?? {},
  });
  return parsed.success ? parsed.data : createSectorProgressState();
}
