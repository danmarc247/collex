/**
 * Where a game closed in a campaign Zone goes on: at the start of the floor it was on. The save names the
 * Zone and floor being played; loading turns that into the Zone's floor checkpoint, so both the resume
 * choice and the gate of the outpost lead there.
 */
import type { Sector2ZoneIdContract, Sector3ZoneIdContract } from '../content/contracts';
import type { Sim } from '../sim';
import { Run } from '../traits';
import {
  ensureSector1State,
  ensureSector2State,
  ensureSector3State,
  requireSector2Ops,
  requireSector3Ops,
  setSector1Progress,
  setSector2Progress,
  setSector3Progress,
} from './flowState';
import { deploySector1Zone, deploySector2Zone, deploySector3Zone } from './flowZone';
import { deployLateZone } from './lateSectorFlow';
import { lateZone, reachLateFloor } from './lateSectorProgress';
import { lateSectorRun } from './lateSectorRun';
import type { SectorFloorDescentState } from './sectorFloorDescent';
import { type Sector1ZoneId, saveFloorCheckpoint } from './sectorProgress';
import { type ResumePoint, registerResumeSource } from './zoneSave';

interface ZoneSector {
  /** The Zone and descent being played in this Sector. */
  playing(sim: Sim): { zoneId: string | null; descent: SectorFloorDescentState | null };
  owns(sim: Sim, zoneId: string): boolean;
  saveCheckpoint(sim: Sim, point: ResumePoint): void;
  deploy(sim: Sim, zoneId: string): boolean;
}

const SECTORS: readonly ZoneSector[] = [
  {
    playing: (sim) => {
      const s = ensureSector1State(sim);
      return { zoneId: s.activeZoneId, descent: s.descent };
    },
    owns: (sim, zoneId) => zoneId in ensureSector1State(sim).progress.zones,
    saveCheckpoint: (sim, { zoneId, floor }) => {
      const s = ensureSector1State(sim);
      setSector1Progress(sim, s, saveFloorCheckpoint(s.progress, zoneId as Sector1ZoneId, floor));
      s.dirty = true;
    },
    deploy: (sim, zoneId) => deploySector1Zone(sim, zoneId as Sector1ZoneId).ok,
  },
  {
    playing: (sim) => {
      const s = ensureSector2State(sim);
      return { zoneId: s.activeZoneId, descent: s.descent };
    },
    owns: (sim, zoneId) => zoneId in ensureSector2State(sim).progress.zones,
    saveCheckpoint: (sim, { zoneId, floor }) => {
      const s = ensureSector2State(sim);
      const ops = requireSector2Ops();
      setSector2Progress(sim, s, ops.saveFloorCheckpoint(s.progress, zoneId as Sector2ZoneIdContract, floor));
      s.dirty = true;
    },
    deploy: (sim, zoneId) => deploySector2Zone(sim, zoneId as Sector2ZoneIdContract).ok,
  },
  {
    playing: (sim) => {
      const s = ensureSector3State(sim);
      return { zoneId: s.activeZoneId, descent: s.descent };
    },
    owns: (sim, zoneId) => zoneId in ensureSector3State(sim).progress.zones,
    saveCheckpoint: (sim, { zoneId, floor }) => {
      const s = ensureSector3State(sim);
      const ops = requireSector3Ops();
      setSector3Progress(sim, s, ops.saveFloorCheckpoint(s.progress, zoneId as Sector3ZoneIdContract, floor));
      s.dirty = true;
    },
    deploy: (sim, zoneId) => deploySector3Zone(sim, zoneId as Sector3ZoneIdContract).ok,
  },
  {
    // Sectors IV and V
    playing: (sim) => {
      const active = lateSectorRun(sim);
      return { zoneId: active?.zone.id ?? null, descent: active?.descent ?? null };
    },
    owns: (_sim, zoneId) => lateZone(zoneId) !== undefined,
    saveCheckpoint: (sim, { zoneId, floor }) => {
      const zone = lateZone(zoneId);
      if (zone) reachLateFloor(sim, zone, floor);
    },
    deploy: (sim, zoneId) => deployLateZone(sim, zoneId).ok,
  },
];

type SimWithResume = Sim & { resumePoint?: ResumePoint };

/** The floor being played. None for a dead player, outside campaign Zones and once the Zone is done. */
export function playedFloor(sim: Sim): ResumePoint | undefined {
  if (sim.world.get(Run)?.flow === 'dead') return undefined;
  for (const sector of SECTORS) {
    const { zoneId, descent } = sector.playing(sim);
    if (zoneId && descent && !descent.extractionGateOpen) return { zoneId, floor: descent.currentFloor };
  }
  return undefined;
}

/** What the title screen may offer: the floor the loaded save was on, until play starts. */
export function offeredResume(sim: Sim): ResumePoint | undefined {
  return (sim as SimWithResume).resumePoint;
}

export function applyResumePoint(sim: Sim, point: ResumePoint | undefined): void {
  const sector = point && SECTORS.find((s) => s.owns(sim, point.zoneId));
  (sim as SimWithResume).resumePoint = sector ? { ...point } : undefined;
  if (sector) sector.saveCheckpoint(sim, point);
}

/** The player chose the outpost, or play has started: the offer is gone, the checkpoint stays. */
export function dropResume(sim: Sim): void {
  (sim as SimWithResume).resumePoint = undefined;
}

/** Starts the offered floor again from its entrance. False when there is none or its Zone is locked. */
export function resumeFloor(sim: Sim): boolean {
  const point = offeredResume(sim);
  dropResume(sim);
  if (!point) return false;
  return SECTORS.find((s) => s.owns(sim, point.zoneId))?.deploy(sim, point.zoneId) ?? false;
}

registerResumeSource({ playedFloor, applyResumePoint });
