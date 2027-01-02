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
import { earlyFloor } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import { nextPlaces, sectorPlaces } from '../nextPlaces';
import { disposeLevelGenWorker, pregenerateLevel, prepareEarlyFloor } from './levelGenAsync';
import type { GameModules } from './modules';

export interface PlaceDownloads {
  /**
   * Before the title, behind the loading circle: downloads and unpacks what the first places need. Later nothing of
   * it has to be fetched. A slow line gives up after a while, and the rest is loaded where it is needed.
   */
  prepare(
    sim: Sim,
    hasProgress: boolean,
    report: (step: 'files' | 'models', share: number) => void,
  ): Promise<void>;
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

/** Longest wait for the first downloads before the title opens anyway. */
const PREPARE_LIMIT_MS = 45_000;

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
  let prepared = false;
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
      const [assets, hero] = await Promise.all([
        import('../../engine/assets/loader'),
        import('../view/actors/heroFile'),
      ]);
      if (!active()) return;
      const tasks: Promise<unknown>[] = [
        hero.loadHero('play'),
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
    async prepare(sim, hasProgress, report) {
      if (disposed || !placeFiles || !files.enabled) return;
      const request = ++generation;
      const active = () => !disposed && request === generation;
      const seed = sim.level.seed;
      const place = resolveTileset(sim.level).id;
      const places = nextPlaces({ place, onTitle: true, hasProgress, clearedZones: new Set() });
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<'late'>((resolve) => {
        timer = setTimeout(() => resolve('late'), PREPARE_LIMIT_MS);
      });
      const load = async (): Promise<'done'> => {
        const lists = await Promise.allSettled([
          placeFiles(place, tier, 'title'),
          ...places.map((id) => placeFiles(id, tier, 'level')),
        ]);
        if (!active()) return 'done';
        const wanted = lists.flatMap((list) => (list.status === 'fulfilled' ? list.value : []));
        report('files', 0);
        await files.fetchNow(wanted, (share) => {
          if (active()) report('files', share);
        });
        if (!active()) return 'done';
        prepared = true;
        const slices = buildTitleWarmupSlices(request, hasProgress, place, seed);
        report('models', 0);
        if (!active()) return 'done';
        // Bound CPU-heavy warmup concurrency and yield between slices so the main thread stays responsive.
        const concurrency = Math.min(2, slices.length);
        let nextIndex = 0;
        let completed = 0;
        const worker = async (): Promise<void> => {
          while (nextIndex < slices.length && active()) {
            const slice = slices[nextIndex++];
            if (!slice) break;
            try {
              await slice();
            } catch {
              // Individual warmup slice failures must not block remaining slices.
            } finally {
              if (active()) report('models', ++completed / slices.length);
            }
            if (nextIndex < slices.length && active()) {
              await new Promise<void>((resolve) => setTimeout(resolve, 0));
            }
          }
        };
        await Promise.all(Array.from({ length: concurrency }, () => worker()));
        return 'done';
      };
      try {
        const result = await Promise.race([load(), late]);
        if (active()) prepared = result === 'done';
      } finally {
        clearTimeout(timer);
        // In-flight requests may still populate the cache after the deadline, but
        // their callbacks must not replace the build or shader status.
        if (active()) generation++;
      }
    },
    shown(sim, now) {
      if (disposed || !placeFiles || !files.enabled) return;
      const currentPlace = resolveTileset(sim.level).id;
      const places = nextPlaces({
        ...now,
        place: currentPlace,
        clearedZones: new Set(listSectorModules().flatMap((m) => m.getHudSummary(sim).clearedZones)),
      });
      const inHub = sim.level.theme === 'hub';
      const next =
        now.onTitle || sim.level.zoneId === 'zone0_prologue'
          ? null
          : earlyFloor(sim, inHub ? (places[0] ?? '') : currentPlace);
      if (next) prepareEarlyFloor(next);
      // The first two places are ready. Let the outpost prefetch later maps after its arrival.
      if (prepared && !now.onTitle && sim.level.theme === 'hub') {
        for (const id of sectorPlaces(currentPlace)) {
          if (id !== currentPlace && !places.includes(id)) places.push(id);
        }
      }
      const request = ++generation;
      cancelIdle();
      files.setPaused(true);
      const lists = places.map((place) => {
        const phase = now.onTitle && !prepared ? 'title' : 'level';
        const forecast =
          inHub && !now.onTitle ? (place === next?.zone ? next : earlyFloor(sim, place)) : null;
        return forecast
          ? placeFiles(place, tier, phase, { seed: forecast.seed, depth: forecast.floor })
          : placeFiles(place, tier, phase);
      });
      // During a descent the rest of the Zone is already resident. The next
      // floor can select the opposite landmark. Generation retries still use
      // the normal foreground loader if their seed changes the selection.
      if (!inHub && next)
        lists.push(placeFiles(currentPlace, tier, 'landmark', { seed: next.seed, depth: next.floor }));
      void Promise.allSettled(lists).then((results) => {
        if (request !== generation || disposed) return;
        // A missing speculative chunk must not prevent travel or other prefetches.
        files.want(results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])));
        files.setPaused(false);
        // On Title in a live browser, pre-decode Zone 0 & Outpost-04 assets across non-blocking idle slices.
        if (now.onTitle && !prepared && typeof document !== 'undefined') {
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
