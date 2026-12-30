/** Downloads the files of the next likely place while the player is busy with this one. */
import {
  createFilePrefetcher,
  DEFAULT_PREFETCH_CONCURRENCY,
  type FilePrefetchOptions,
} from '../../engine/assets/filePrefetch';
import type { SurfaceId } from '../../engine/assets/manifest';
import { activeAssetScope } from '../../engine/assets/residency';
import type { TierName } from '../../engine/quality';
import type { createEngine } from '../../engine/renderer';
import { resolveTileset } from '../../shared/tilesets';
import { warmCombatOnce } from '../../sim/combatWarmup';
import { listSectorModules } from '../../sim/content/registry';
import type { Sim } from '../../sim/world/sim';
import { nextPlaces } from '../nextPlaces';
import { disposeLevelGenWorker, pregenerateLevel } from './levelGenAsync';
import type { GameModules } from './modules';

export interface PlaceDownloads {
  /** The title or a finished level is shown: fetch what probably comes next. */
  shown(sim: Sim, now: { onTitle: boolean; hasProgress: boolean }): void;
  /** A place is loading: its own files go first. */
  pause(): void;
  dispose(): void;
}

const ZONE0_SURFACES: readonly SurfaceId[] = ['ph_painted_concrete', 'ph_b7_chipped_concrete'];
const OUTPOST04_SURFACES: readonly SurfaceId[] = ['ph_extra_clean_asphalt', 'ph_extra_ribbed_concrete_wall'];
const OUTPOST04_STATIONS = [
  'grit_station_supply_locker',
  'grit_station_workbench',
  'grit_station_telemetry_rack',
  'grit_station_salvage_press',
] as const;
const OUTPOST04_OPERATORS = ['op_quartermaster', 'op_optics_tech', 'op_telemetry_archivist'] as const;

type PreloadRenderer = Awaited<ReturnType<typeof createEngine>>['renderer'];
let boundRenderer: PreloadRenderer | null = null;

/** Binds the active renderer so Title idle preloading can warm the shared PMREM environment map. */
export function bindPreloadRenderer(renderer: PreloadRenderer | null): void {
  boundRenderer = renderer;
}

interface IdleHandle {
  cancel(): void;
}

function scheduleIdle(task: () => void): IdleHandle {
  const g = globalThis as typeof globalThis & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof g.requestIdleCallback === 'function') {
    const id = g.requestIdleCallback(task, { timeout: 250 });
    return { cancel: () => g.cancelIdleCallback?.(id) };
  }
  const id = setTimeout(task, 32);
  return { cancel: () => clearTimeout(id) };
}

export function createPlaceDownloads(
  placeFiles: GameModules['placeFiles'],
  tier: TierName,
  opts: FilePrefetchOptions,
): PlaceDownloads {
  const files = createFilePrefetcher({ concurrency: DEFAULT_PREFETCH_CONCURRENCY, ...opts });
  let generation = 0;
  let disposed = false;
  let idleHandle: IdleHandle | null = null;

  const cancelIdle = (): void => {
    idleHandle?.cancel();
    idleHandle = null;
  };

  const runIdleQueue = (request: number, slices: readonly (() => Promise<void>)[]): void => {
    let index = 0;
    const step = (): void => {
      idleHandle = null;
      if (disposed || request !== generation || index >= slices.length) return;
      const run = slices[index++];
      if (!run) return;
      void run()
        .catch(() => {})
        .finally(() => {
          if (disposed || request !== generation || index >= slices.length) return;
          idleHandle = scheduleIdle(step);
        });
    };
    idleHandle = scheduleIdle(step);
  };

  const buildTitleWarmupSlices = (
    request: number,
    hasProgress: boolean,
    savedPlace: string,
    seed: number,
  ): (() => Promise<void>)[] => {
    const active = () => !disposed && request === generation;
    const inSector1 = !hasProgress || savedPlace === 'projection_sanctuary' || savedPlace === 'corroded_noir';

    const warmPregenLevels = async (): Promise<void> => {
      if (!active()) return;
      void pregenerateLevel('hub', seed, 0);
    };

    const warmCoreRigsAndSurfaces = async (): Promise<void> => {
      const assets = await import('../../engine/assets/loader');
      if (!active()) return;
      const tasks: Promise<unknown>[] = [
        assets.loadCharacter('auditor', 'core'),
        assets.loadCharacter('standin', 'core'),
        assets.loadCharacter('actor', 'core'),
        assets.loadCharacter('enforcer', 'core'),
        assets.loadCharacter('heretic', 'core'),
        assets.loadCharacter('runner', 'core'),
        assets.loadKitDetails(),
      ];
      await Promise.allSettled(tasks);
    };

    const warmZone0 = async (): Promise<void> => {
      const assets = await import('../../engine/assets/loader');
      if (!active()) return;
      const tasks: Promise<unknown>[] = [
        ...ZONE0_SURFACES.map((id) => assets.loadSurface(id, 'sector-1')),
        assets.loadPropModel('transit_case', 0.64, 'sector-1'),
      ];
      await Promise.allSettled(tasks);
    };

    const warmOutpost04SurfacesAndProps = async (): Promise<void> => {
      const assets = await import('../../engine/assets/loader');
      if (!active()) return;
      const tasks: Promise<unknown>[] = [
        ...OUTPOST04_SURFACES.map((id) => assets.loadSurface(id, 'sector-1')),
        assets.loadPropModel('grit_b2_breaker_cabinet', 1.25, 'sector-1'),
      ];
      await Promise.allSettled(tasks);
    };

    const warmOutpost04Stations = async (): Promise<void> => {
      const [assets, stationMod, operatorMod, crewMod, { TIER }] = await Promise.all([
        import('../../engine/assets/loader'),
        import('../view/level/stations/stationModels'),
        import('../view/level/stations/operatorModel'),
        import('../view/actors/hubNpcView/crewBodies'),
        import('../view/level/tuning'),
      ]);
      if (!active()) return;
      if (activeAssetScope() === undefined) assets.setActiveAssetScope('sector-1');
      await Promise.allSettled([
        ...OUTPOST04_STATIONS.map((id) => stationMod.loadHubStationTemplate(id)),
        ...OUTPOST04_OPERATORS.map((id) => operatorMod.loadHubOperatorTemplate(id, TIER[tier].detail)),
        crewMod.loadHubCrew(TIER[tier].detail),
      ]);
    };

    const warmEnv = async (): Promise<void> => {
      if (!active() || !boundRenderer) return;
      const envMod = await import('../view/level/atmosphere/environment');
      if (!active() || !boundRenderer) return;
      envMod.neonEnvironment(boundRenderer);
    };

    const warmCombat = async (): Promise<void> => {
      if (!active()) return;
      warmCombatOnce();
    };

    if (!inSector1) return [warmEnv, warmPregenLevels, warmCoreRigsAndSurfaces, warmCombat];
    return hasProgress
      ? [
          warmEnv,
          warmPregenLevels,
          warmCoreRigsAndSurfaces,
          warmOutpost04SurfacesAndProps,
          warmOutpost04Stations,
          warmZone0,
          warmCombat,
        ]
      : [
          warmEnv,
          warmCoreRigsAndSurfaces,
          warmZone0,
          warmPregenLevels,
          warmOutpost04SurfacesAndProps,
          warmOutpost04Stations,
          warmCombat,
        ];
  };

  return {
    shown(sim, now) {
      if (disposed || !placeFiles || !files.enabled) return;
      const currentPlace = resolveTileset(sim.level).id;
      const places = nextPlaces({
        ...now,
        place: currentPlace,
        clearedZones: new Set(listSectorModules().flatMap((m) => m.getHudSummary(sim).clearedZones)),
      });
      const request = ++generation;
      cancelIdle();
      files.setPaused(true);
      void Promise.allSettled(
        places.map((place) => placeFiles(place, tier, now.onTitle ? 'title' : 'level')),
      ).then((results) => {
        if (request !== generation || disposed) return;
        // A missing speculative chunk must not prevent travel or other prefetches.
        files.want(results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])));
        files.setPaused(false);
        // On Title in a live browser, pre-decode Zone 0 & Outpost-04 assets across non-blocking idle slices.
        if (now.onTitle && typeof document !== 'undefined') {
          runIdleQueue(
            request,
            buildTitleWarmupSlices(request, now.hasProgress, currentPlace, sim.level.seed),
          );
        }
      });
    },
    pause() {
      generation++;
      cancelIdle();
      files.setPaused(true);
    },
    dispose() {
      disposed = true;
      generation++;
      cancelIdle();
      files.dispose();
      disposeLevelGenWorker();
    },
  };
}
