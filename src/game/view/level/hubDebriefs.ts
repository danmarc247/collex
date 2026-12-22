import {
  createDebriefTracker,
  type DebriefBeaconsSnapshot,
  snapshotDebriefBeacons,
  syncDebriefsFromProgress,
} from '../../../sim/npc/hubProgression';
import type { Sim } from '../../../sim/sim';

/** Recompute the beacon snapshot only when progress changes. Seen topics only accumulate. */
export function createDebriefFeed() {
  const baseDebriefs = createDebriefTracker();
  let lastDebriefRuns = -1;
  let lastSeenCount = -1;
  let lastDebriefDeaths = -1;
  let lastDebriefKnow = -1;
  let cachedDebriefs: DebriefBeaconsSnapshot = snapshotDebriefBeacons(baseDebriefs);

  let lastWings = -1,
    lastBoss = false;
  return (
    s: Sim,
    sectorsCleared: number,
    deaths: number,
    know: number,
    wingsCleared: number,
    bossDefeated: boolean,
  ) => {
    const seenCount = s.seenBeatIds?.size ?? 0;
    if (
      wingsCleared !== lastWings ||
      bossDefeated !== lastBoss ||
      seenCount !== lastSeenCount ||
      sectorsCleared !== lastDebriefRuns ||
      deaths !== lastDebriefDeaths ||
      know !== lastDebriefKnow
    ) {
      lastSeenCount = seenCount;
      lastWings = wingsCleared;
      lastBoss = bossDefeated;
      lastDebriefRuns = sectorsCleared;
      lastDebriefDeaths = deaths;
      lastDebriefKnow = know;
      cachedDebriefs = snapshotDebriefBeacons(
        syncDebriefsFromProgress(baseDebriefs, {
          runs: sectorsCleared,
          seenChapters: [...(s.seenBeatIds ?? [])],
          deaths,
          know,
          wingsCleared,
          bossDefeated,
        }),
      );
    }

    return cachedDebriefs;
  };
}
