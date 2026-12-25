/** Downloads the files of the next likely place while the player is busy with this one. */
import { createFilePrefetcher, type FilePrefetchOptions } from '../../engine/assets/filePrefetch';
import type { TierName } from '../../engine/quality';
import { resolveTileset } from '../../shared/tilesets';
import { listSectorModules } from '../../sim/content/registry';
import type { Sim } from '../../sim/world/sim';
import { nextPlaces } from '../nextPlaces';
import type { GameModules } from './modules';

export interface PlaceDownloads {
  /** The title or a finished level is shown: fetch what probably comes next. */
  shown(sim: Sim, now: { onTitle: boolean; hasProgress: boolean }): void;
  /** A place is loading: its own files go first. */
  pause(): void;
  dispose(): void;
}

export function createPlaceDownloads(
  placeFiles: GameModules['placeFiles'],
  tier: TierName,
  opts: FilePrefetchOptions,
): PlaceDownloads {
  const files = createFilePrefetcher(opts);
  let generation = 0;
  let disposed = false;
  return {
    shown(sim, now) {
      if (disposed || !placeFiles || !files.enabled) return;
      const places = nextPlaces({
        ...now,
        place: resolveTileset(sim.level).id,
        clearedZones: new Set(listSectorModules().flatMap((m) => m.getHudSummary(sim).clearedZones)),
      });
      const request = ++generation;
      files.setPaused(true);
      void Promise.allSettled(
        places.map((place) => placeFiles(place, tier, now.onTitle ? 'title' : 'level')),
      ).then((results) => {
        if (request !== generation) return;
        // A missing speculative chunk must not prevent travel or other prefetches.
        files.want(results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])));
        files.setPaused(false);
      });
    },
    pause() {
      generation++;
      files.setPaused(true);
    },
    dispose() {
      disposed = true;
      generation++;
      files.dispose();
    },
  };
}
