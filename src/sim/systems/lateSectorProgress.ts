/**
 * Rules for the Zones of Sectors IV and V: order, floors, levels, clearing and resume floors.
 * The state itself belongs to the sector modules, which also parse and save it.
 */
import { getSectorModule, getZoneModule } from '../content/registry';
import type { Sim } from '../sim';
import type { ZoneProgress } from './sectorProgress';

export type LateSectorId = 'sector4' | 'sector5';

export interface LateZone {
  readonly id: string;
  readonly sectorId: LateSectorId;
  readonly floors: number;
}

/** What both sector modules keep. */
export interface LateSectorProgress {
  readonly zones: Readonly<Record<string, ZoneProgress>>;
  readonly floorCheckpoints: Readonly<Record<string, number | undefined>>;
  /** Sector IV only: the operator signed the way to Outpost V. */
  readonly canAccessOutpost5?: boolean;
}

const zone = (sectorId: LateSectorId, id: string, floors: number): LateZone => ({ id, sectorId, floors });

/** In the order they open. */
export const LATE_ZONES: Readonly<Record<LateSectorId, readonly LateZone[]>> = Object.freeze({
  sector4: [
    zone('sector4', 'white_void', 3),
    zone('sector4', 'schematic_vellum', 4),
    zone('sector4', 'frost_monolith', 5),
  ],
  sector5: [
    zone('sector5', 'splintered_web', 3),
    zone('sector5', 'astrolabe_abyss', 4),
    zone('sector5', 'synaptic_cortex', 5),
  ],
});

/** A Zone boss stands this far above its Zone (docs/engineering/campaign-zone-level-table.md). */
const BOSS_LEVEL_DELTA = 3;

const byId = new Map(Object.values(LATE_ZONES).flatMap((zones) => zones.map((z) => [z.id, z] as const)));

export const lateZone = (id: string): LateZone | undefined => byId.get(id);

export function lateZoneLevel(z: LateZone): number {
  const level = getZoneModule(z.id)?.targetLevel;
  if (level === undefined) throw new Error(`Zone '${z.id}' has no level.`);
  return level;
}

export const lateBossLevel = (z: LateZone): number => lateZoneLevel(z) + BOSS_LEVEL_DELTA;

export function lateProgress(sim: Sim, sectorId: LateSectorId): LateSectorProgress {
  const mod = getSectorModule(sectorId);
  if (!mod) throw new Error(`Sector '${sectorId}' is not registered.`);
  return (mod.readFromSim?.(sim) ?? mod.createInitialProgress()) as LateSectorProgress;
}

/** Writes through the module's parser, which derives what depends on the Zones. */
function write(sim: Sim, sectorId: LateSectorId, next: LateSectorProgress): void {
  const mod = getSectorModule(sectorId);
  mod?.writeToSim?.(sim, mod.parseProgress(next));
}

const isClear = (p: LateSectorProgress, id: string): boolean => p.zones[id]?.status === 'cleared';

export const lateSectorCleared = (p: LateSectorProgress, sectorId: LateSectorId): boolean =>
  LATE_ZONES[sectorId].every((z) => isClear(p, z.id));

/** The first Zone is open from the start, every other one after the Zone before it. */
export function isLateZoneOpen(p: LateSectorProgress, z: LateZone): boolean {
  const zones = LATE_ZONES[z.sectorId];
  const before = zones[zones.indexOf(z) - 1];
  return before === undefined || isClear(p, before.id);
}

/** Floor the next start of the Zone begins on. */
export const lateNextFloor = (p: LateSectorProgress, z: LateZone): number =>
  Math.min(z.floors, Math.max(1, p.floorCheckpoints[z.id] ?? 1));

/** The player reached a floor: the Zone is in progress and starts there next time. */
export function reachLateFloor(sim: Sim, z: LateZone, floor: number): void {
  const p = lateProgress(sim, z.sectorId);
  const at = p.zones[z.id];
  write(sim, z.sectorId, {
    ...p,
    zones: {
      ...p.zones,
      [z.id]:
        at?.status === 'cleared' ? at : { status: 'in_progress', bossDefeated: false, mapEmptied: false },
    },
    floorCheckpoints: { ...p.floorCheckpoints, [z.id]: floor },
  });
}

/** After a death or a clear the Zone starts on floor 1 again. */
export function resetLateFloor(sim: Sim, z: LateZone): void {
  const p = lateProgress(sim, z.sectorId);
  if (p.floorCheckpoints[z.id] === undefined) return;
  const { [z.id]: _, ...floorCheckpoints } = p.floorCheckpoints;
  write(sim, z.sectorId, { ...p, floorCheckpoints });
}

export function clearLateZone(sim: Sim, z: LateZone): void {
  resetLateFloor(sim, z);
  const p = lateProgress(sim, z.sectorId);
  const cleared: ZoneProgress = { status: 'cleared', bossDefeated: true, mapEmptied: true };
  write(sim, z.sectorId, { ...p, zones: { ...p.zones, [z.id]: cleared } });
}

/** The gate operator of Outpost IV signs the way to Outpost V. True when this changed something. */
export function signOutpost5(sim: Sim): boolean {
  const p = lateProgress(sim, 'sector4');
  if (p.canAccessOutpost5 || !lateSectorCleared(p, 'sector4')) return false;
  write(sim, 'sector4', { ...p, canAccessOutpost5: true });
  return true;
}
