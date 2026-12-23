import {
  createDebriefTracker,
  type DebriefBeaconsSnapshot,
  postStoryDebriefs,
  snapshotDebriefBeacons,
  syncDebriefsFromProgress,
} from '../../../sim/npc/hubProgression';
import { isStoryOver } from '../../../sim/npc/postStoryCast';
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
    lastBoss = false,
    lastEnding = '',
    lastDepth = -1;
  return (
    s: Sim,
    sectorsCleared: number,
    deaths: number,
    know: number,
    wingsCleared: number,
    bossDefeated: boolean,
    hubDepth: number,
  ) => {
    const ending = s.storyEnding?.() ?? '';
    const seenCount = s.seenBeatIds?.size ?? 0;
    if (
      ending !== lastEnding ||
      hubDepth !== lastDepth ||
      wingsCleared !== lastWings ||
      bossDefeated !== lastBoss ||
      seenCount !== lastSeenCount ||
      sectorsCleared !== lastDebriefRuns ||
      deaths !== lastDebriefDeaths ||
      know !== lastDebriefKnow
    ) {
      lastEnding = ending;
      lastDepth = hubDepth;
      lastSeenCount = seenCount;
      lastWings = wingsCleared;
      lastBoss = bossDefeated;
      lastDebriefRuns = sectorsCleared;
      lastDebriefDeaths = deaths;
      lastDebriefKnow = know;
      cachedDebriefs = snapshotDebriefBeacons(
        isStoryOver(ending)
          ? postStoryDebriefs(s.seenBeatIds ?? new Set(), hubDepth)
          : syncDebriefsFromProgress(baseDebriefs, {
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
