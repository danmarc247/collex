/** Which operators of Outpost I have something new to say. The `!` over them and their map pins read this. */
import {
  createDebriefTracker,
  type DebriefBeaconsSnapshot,
  HUB_OPERATOR_DIRECTORY,
  HUB_OPERATOR_IDS,
  postStoryDebriefs,
  SECTOR_01_TOTAL_ZONES,
  snapshotDebriefBeacons,
  syncDebriefsFromProgress,
} from '../../sim/npc/hubProgression';
import { isStoryOver, STATION_OF_ROLE } from '../../sim/npc/postStoryCast';
import { observeRun } from '../../sim/observations';
import type { Sim } from '../../sim/world/sim';
import { clearedSector1Zones } from './telemetryWall';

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

interface DebriefBridge {
  readonly debriefs?: DebriefBeaconsSnapshot;
  readonly telemetryWall?: { readonly wingsCleared: number; readonly bossDefeated: boolean };
}

/** The same object until something changes. */
export function createOperatorDebriefs(): (sim: Sim) => DebriefBeaconsSnapshot {
  const read = createDebriefFeed();
  return (sim) => {
    const { debriefs, telemetryWall } = sim as Sim & DebriefBridge;
    if (debriefs) return debriefs;
    const run = observeRun(sim);
    const zones = clearedSector1Zones(sim).length;
    return read(
      sim,
      run?.sectorsCleared ?? 0,
      run?.deaths ?? 0,
      run?.friction ?? 0,
      telemetryWall?.wingsCleared ?? zones,
      telemetryWall?.bossDefeated ?? zones >= SECTOR_01_TOTAL_ZONES,
      run?.depth ?? 0,
    );
  };
}

/** What the operator at `station` still has to report; empty for everybody else. */
export function openDebriefs(debriefs: DebriefBeaconsSnapshot, station: string): readonly string[] {
  const id = HUB_OPERATOR_IDS.find((o) => STATION_OF_ROLE[HUB_OPERATOR_DIRECTORY[o].npcRole] === station);
  return id ? debriefs.operators[id].unreadTopics : [];
}
