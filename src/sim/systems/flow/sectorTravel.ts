import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import type { SectorZoneProgress } from '../../content/contracts';
import type { DeploymentOptions, SectorTravel } from '../../content/sectorTravel';
import type { Sim } from '../../world/sim';
import {
  ensureSector1State,
  ensureSector2State,
  ensureSector3State,
  isPrologueZone1Unlocked,
  liveSector1States,
  liveSector2States,
  liveSector3States,
  requireSector2Ops,
  requireSector3Ops,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
} from '../flowState';
import {
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
  descendSector1Floor,
  descendSector2Floor,
  descendSector3Floor,
  extractSector1Zone,
  extractSector2Zone,
  extractSector3Zone,
} from '../flowZone';
import type { SimInternal } from '../internal';
import { deployLateZone, exitLateFloor } from '../lateSectorFlow';
import {
  isLateZoneOpen,
  type LateSectorId,
  lateNextFloor,
  lateProgress,
  lateZone,
  reachLateFloor,
  resetLateFloor,
} from '../lateSectorProgress';
import { lateSectorRun } from '../lateSectorRun';
import type { SectorFloorDescentState } from '../sectorFloorDescent';
import {
  getFloorCheckpoint,
  isZoneUnlocked,
  resetFloorCheckpointOnDeath,
  SECTOR1_ZONE_MAX_FLOORS,
  saveFloorCheckpoint,
} from '../sectorProgress';

interface LiveRun<Z extends string> {
  readonly progress: { readonly zones: Readonly<Record<Z, SectorZoneProgress>> };
  readonly activeZoneId: Z | null;
  readonly descent: SectorFloorDescentState | null;
  dirty: boolean;
}

/** The first three sectors share the same exit rules and save their checkpoint when leaving. */
function descentTravel<Z extends string, S extends LiveRun<Z>>(rules: {
  ids: readonly Z[];
  live: WeakMap<object, S>;
  ensure(sim: Sim): S;
  deploy(sim: Sim, zone: Z, options?: DeploymentOptions): { ok: boolean };
  descend(sim: Sim): { ok: boolean };
  extract(sim: Sim): { ok: boolean };
  floors(zone: Z): number;
  unlocked(sim: Sim, state: S, zone: Z): boolean;
  nextFloor(state: S, zone: Z): number;
  save(sim: Sim, state: S, zone: Z, floor: number): void;
  reset(sim: Sim, state: S, zone: Z): void;
}): SectorTravel {
  return {
    active(sim) {
      const current = rules.live.get(sim.world);
      return Boolean(current?.activeZoneId && current.descent);
    },
    status(sim, id) {
      const zone = rules.ids.find((candidate) => candidate === id);
      if (!zone) return null;
      const state = rules.ensure(sim);
      return {
        floors: rules.floors(zone),
        unlocked: rules.unlocked(sim, state, zone),
        status: state.progress.zones[zone].status,
        nextFloor: rules.nextFloor(state, zone),
      };
    },
    deploy(sim, id, options) {
      const zone = rules.ids.find((candidate) => candidate === id);
      return zone !== undefined && rules.deploy(sim, zone, options).ok;
    },
    playedFloor(sim) {
      const state = rules.live.get(sim.world);
      if (!state?.activeZoneId || !state.descent || state.descent.extractionGateOpen) return;
      return { zoneId: state.activeZoneId, floor: state.descent.currentFloor };
    },
    checkpoint(sim, point) {
      const state = point ? rules.ensure(sim) : rules.live.get(sim.world);
      const zone = point ? rules.ids.find((id) => id === point.zoneId) : state?.activeZoneId;
      const floor = point?.floor ?? (state?.descent?.extractionGateOpen ? 1 : state?.descent?.currentFloor);
      if (!state || !zone || !floor) return;
      rules.save(sim, state, zone, floor);
      state.dirty = true;
    },
    onDeath(sim) {
      const state = rules.live.get(sim.world);
      if (!state?.activeZoneId) return;
      rules.reset(sim, state, state.activeZoneId);
      state.dirty = true;
    },
    exit(sim) {
      const state = rules.live.get(sim.world);
      if (!state?.activeZoneId || !state.descent) return false;
      const { currentFloor, totalFloors, extractionGateOpen } = state.descent;
      return currentFloor < totalFloors ? rules.descend(sim).ok : extractionGateOpen && rules.extract(sim).ok;
    },
  };
}

export const sector1Travel = descentTravel({
  ids: SECTOR_CATALOG[1].zoneTilesets,
  live: liveSector1States,
  reset: (sim, s, id) => setSector1Progress(sim, s, resetFloorCheckpointOnDeath(s.progress, id)),
  ensure: ensureSector1State,
  deploy: deploySector1Zone,
  descend: descendSector1Floor,
  extract: extractSector1Zone,
  floors: (id) => SECTOR1_ZONE_MAX_FLOORS[id],
  unlocked: (sim, s, id) => isPrologueZone1Unlocked(sim) && isZoneUnlocked(s.progress, id),
  nextFloor: (s, id) => getFloorCheckpoint(s.progress, id),
  save: (sim, s, id, floor) => setSector1Progress(sim, s, saveFloorCheckpoint(s.progress, id, floor)),
});
export const sector2Travel = descentTravel({
  ids: SECTOR_CATALOG[2].zoneTilesets,
  live: liveSector2States,
  reset: (sim, s, id) =>
    setSector2Progress(sim, s, requireSector2Ops().resetFloorCheckpointOnDeath(s.progress, id)),
  ensure: ensureSector2State,
  deploy: deploySector2Zone,
  descend: descendSector2Floor,
  extract: extractSector2Zone,
  floors: (id) => requireSector2Ops().getZoneSpec(id).floors,
  unlocked: (_, s, id) => requireSector2Ops().isZoneUnlocked(s.progress, id),
  nextFloor: (s, id) => requireSector2Ops().getFloorCheckpoint(s.progress, id),
  save: (sim, s, id, floor) =>
    setSector2Progress(sim, s, requireSector2Ops().saveFloorCheckpoint(s.progress, id, floor)),
});
export const sector3Travel = descentTravel({
  ids: SECTOR_CATALOG[3].zoneTilesets,
  live: liveSector3States,
  reset: (sim, s, id) =>
    setSector3Progress(sim, s, requireSector3Ops().resetFloorCheckpointOnDeath(s.progress, id)),
  ensure: ensureSector3State,
  deploy: deploySector3Zone,
  descend: descendSector3Floor,
  extract: extractSector3Zone,
  floors: (id) => requireSector3Ops().getZoneSpec(id).floors,
  unlocked: (_, s, id) => requireSector3Ops().isZoneUnlocked(s.progress, id),
  nextFloor: (s, id) => requireSector3Ops().getFloorCheckpoint(s.progress, id),
  save: (sim, s, id, floor) =>
    setSector3Progress(sim, s, requireSector3Ops().saveFloorCheckpoint(s.progress, id, floor)),
});

export function lateTravel(sectorId: LateSectorId): SectorTravel {
  const active = (sim: Sim) =>
    lateSectorRun(sim)?.zone.sectorId === sectorId ||
    (sectorId === 'sector5' && sim.level.zoneId === SECTOR_CATALOG[5].finaleTileset);
  return {
    active,
    status(sim, id) {
      const z = lateZone(id);
      if (z?.sectorId !== sectorId) return null;
      const p = lateProgress(sim, sectorId);
      return {
        floors: z.floors,
        status: p.zones[id]?.status ?? 'uncleared',
        unlocked: isLateZoneOpen(p, z),
        nextFloor: lateNextFloor(p, z),
      };
    },
    deploy: (sim, id, options) => lateZone(id)?.sectorId === sectorId && deployLateZone(sim, id, options).ok,
    // These sectors persist on entry to each floor. A clear resets the checkpoint.
    checkpoint(sim, point) {
      if (!point) return;
      const zone = lateZone(point.zoneId);
      if (zone?.sectorId === sectorId) reachLateFloor(sim, zone, point.floor);
    },
    playedFloor(sim) {
      const current = lateSectorRun(sim);
      if (current?.zone.sectorId !== sectorId || current.descent.extractionGateOpen) return;
      return { zoneId: current.zone.id, floor: current.descent.currentFloor };
    },
    onDeath(sim) {
      const current = lateSectorRun(sim);
      if (current?.zone.sectorId === sectorId) resetLateFloor(sim, current.zone);
    },
    exit: (sim) => active(sim) && exitLateFloor(sim as SimInternal) === true,
  };
}
