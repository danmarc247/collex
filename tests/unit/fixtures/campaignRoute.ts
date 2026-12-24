/**
 * The whole campaign route as data, and saves that stand at any point of it.
 * Used by the unit test and the end-to-end test of the Sector transitions.
 */

import type { Sector2ProgressionOps } from '../../../src/sim/content/contracts';
import { getSectorOps } from '../../../src/sim/content/registry';
import type { Sector3ProgressionOps } from '../../../src/sim/content/sector3Contracts';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { type ExtendedSaveData, parseSave, sectorProgressToSave, toSave } from '../../../src/sim/save';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/sectors';
import {
  authorizeOutpost2Exit,
  createSectorProgressState,
  markZoneCleared,
  type Sector1ZoneId,
} from '../../../src/sim/systems/sectorProgress';
import { equipFighter, type Fighter } from './fighter';

export interface RouteZone {
  readonly id: string;
  readonly floors: number;
  /** Level its enemies roll around on the first pass (docs/engineering/campaign-zone-level-table.md). */
  readonly level: number;
}

export interface RouteStop {
  /** Hub depth, equal to the outpost number the run keeps. */
  readonly depth: number;
  readonly name: string;
  readonly hub: string;
  readonly sector: string;
  readonly zones: readonly [RouteZone, RouteZone, RouteZone];
  /** Station whose operator signs the way onward once all three Zones are clear. */
  readonly signsAt: 'supervisor' | 'gate';
  /** The next outpost; `null` at Outpost V, whose gate leads to the finale. */
  readonly next: string | null;
}

const zones = (...rows: [string, number, number][]) =>
  rows.map(([id, floors, level]) => ({ id, floors, level })) as unknown as RouteStop['zones'];

export const ROUTE: readonly RouteStop[] = [
  {
    depth: 0,
    name: 'Outpost-04',
    hub: 'projection_sanctuary',
    sector: 'sector1',
    zones: zones(['corroded_noir', 3, 1], ['subdeck_media', 4, 3], ['cyanotype_vault', 5, 5]),
    signsAt: 'supervisor',
    next: 'hub_foundry',
  },
  {
    depth: 1,
    name: 'Outpost II',
    hub: 'hub_foundry',
    sector: 'sector2',
    zones: zones(['sodium_lightbox', 3, 7], ['ferrofluid_forge', 4, 9], ['amber_dew', 5, 11]),
    signsAt: 'gate',
    next: 'hub_gallery',
  },
  {
    depth: 2,
    name: 'Outpost III',
    hub: 'hub_gallery',
    sector: 'sector3',
    zones: zones(['bloom_gallery', 3, 13], ['triptych_monolith', 4, 15], ['polarized_prism', 5, 17]),
    signsAt: 'gate',
    next: 'hub_bleach',
  },
  {
    depth: 3,
    name: 'Outpost IV',
    hub: 'hub_bleach',
    sector: 'sector4',
    zones: zones(['white_void', 3, 19], ['schematic_vellum', 4, 21], ['frost_monolith', 5, 23]),
    signsAt: 'gate',
    next: 'hub_collapse',
  },
  {
    depth: 4,
    name: 'Outpost V',
    hub: 'hub_collapse',
    sector: 'sector5',
    zones: zones(['splintered_web', 3, 24], ['astrolabe_abyss', 4, 25], ['synaptic_cortex', 5, 26]),
    signsAt: 'gate',
    next: null,
  },
];

export const FINALE_ZONE = 'wet_room_finale';

export interface SaveOptions {
  /** Zones of this outpost's Sector that are clear. Default 0. */
  readonly cleared?: number;
  /** The operator has signed the way to the next outpost. */
  readonly signed?: boolean;
  readonly level?: number;
  readonly loadout?: Pick<Fighter, 'weapon' | 'tier'>;
  readonly finaleBossDefeated?: boolean;
  /** The story lets a character refuse from 15 on. Default 0. */
  readonly friction?: number;
  /** Seen story beats that would otherwise come first at a station. */
  readonly seenBeatIds?: readonly string[];
}

const SEALED = { status: 'cleared', bossDefeated: true, mapEmptied: true } as const;
const clearance = <Id extends string>(zoneId: Id) => ({
  zoneId,
  remainingHostiles: 0,
  clearancePct: 100,
  mapEmptied: true,
  bossDefeated: true,
  tick: 1,
});

/** Writes the progress of one Sector with the game's own rules for clearing and signing. */
function writeSector(save: ExtendedSaveData, stop: RouteStop, cleared: number, signed: boolean): void {
  const done = stop.zones.slice(0, cleared).map((z) => z.id);
  if (stop.sector === 'sector1') {
    let p = createSectorProgressState();
    for (const id of done as Sector1ZoneId[]) {
      p = markZoneCleared(p, id, { mapEmptied: true, bossDefeated: true, tick: 1 }).state;
    }
    if (signed) p = authorizeOutpost2Exit(p, { tick: 1 }).state;
    save.sectorProgress = sectorProgressToSave(p);
    save.sector1Progress = save.sectorProgress;
    return;
  }
  if (stop.sector === 'sector2') {
    const ops = getSectorOps<Sector2ProgressionOps>('sector2');
    if (!ops) throw new Error('no Sector II rules');
    let p = ops.createProgressState();
    for (const id of done) p = ops.syncZoneFromSectorClearance(p, clearance(id as 'amber_dew')).state;
    if (signed) p = ops.authorizeOutpost3Exit(p, { tick: 1 }).state;
    save.sector2Progress = p;
    return;
  }
  if (stop.sector === 'sector3') {
    const ops = getSectorOps<Sector3ProgressionOps>('sector3');
    if (!ops) throw new Error('no Sector III rules');
    let p = ops.authorizeOutpost3(ops.createProgressState());
    for (const id of done) p = ops.syncZoneFromSectorClearance(p, clearance(id as 'bloom_gallery')).state;
    if (signed) p = ops.authorizeOutpost4Exit(p, { tick: 1 }).state;
    save.sector3Progress = p;
    return;
  }
  const progress = {
    zones: Object.fromEntries(done.map((id) => [id, SEALED])),
    ...(stop.sector === 'sector4' ? { canAccessOutpost5: signed } : {}),
  };
  save.sectorProgressById = { ...save.sectorProgressById, [stop.sector]: progress };
}

/** A save standing in the outpost at `depth`, with every earlier Sector clear and signed. */
export function saveAt(depth: number, o: SaveOptions = {}): ExtendedSaveData {
  ensureBuiltInSectorsRegistered();
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
  const level = o.level ?? ROUTE[depth]?.zones[0].level ?? 1;
  if (o.loadout) equipFighter(sim as SimInternal, { ...o.loadout, level });
  const save: ExtendedSaveData = toSave(sim);
  destroySim(sim);
  for (const stop of ROUTE.slice(0, depth + 1)) {
    const here = stop.depth === depth;
    writeSector(save, stop, here ? (o.cleared ?? 0) : 3, here ? (o.signed ?? false) : true);
  }
  save.run.outpost = depth;
  save.run.sectorsCleared = depth * 3 + (o.cleared ?? 0);
  save.run.level = level;
  // There is no XP past level 30.
  save.run.xp = save.run.level < 30 ? 5 : 0;
  save.inventory.currencies.scrip = 500;
  save.inventory.stims = 3;
  if (o.friction !== undefined) save.run.friction = o.friction;
  if (o.finaleBossDefeated) save.finaleBossDefeated = true;
  if (o.seenBeatIds) save.seenBeatIds = [...o.seenBeatIds];
  const parsed = parseSave(JSON.parse(JSON.stringify(save)));
  if (!parsed) throw new Error(`the save for depth ${depth} is invalid`);
  return parsed;
}
