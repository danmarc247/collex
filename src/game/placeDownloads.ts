/** Downloads the files of the next likely place while the player is busy with this one. */
import { createFilePrefetcher, type FilePrefetchOptions } from '../engine/assets/filePrefetch';
import type { TierName } from '../engine/quality';
import { listSectorModules } from '../sim/content/registry';
import type { Sim } from '../sim/sim';
import type { GameModules } from './modules';
import { nextPlaces } from './nextPlaces';
import { resolveTileset } from './view/level/tilesets';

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
  return {
    shown(sim, now) {
      if (!placeFiles) return;
      const places = nextPlaces({
        ...now,
        place: resolveTileset(sim.level).id,
        clearedZones: new Set(listSectorModules().flatMap((m) => m.getHudSummary(sim).clearedZones)),
      });
      files.want(places.flatMap((place) => placeFiles(place, tier)));
      files.setPaused(false);
    },
    pause: () => files.setPaused(true),
    dispose: () => files.dispose(),
  };
}
