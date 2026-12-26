import { CAMPAIGN_DENSITY } from './placementTuning';
import type { Level, Spawn } from './schema';

/** Stable prefixes preserve paid kill indices if a character re-enters at a higher level. */
export function campaignPopulation(level: Level, playerLevel: number): Spawn[] {
  const required = new Set<number>();
  const rooms = new Set<number>();
  for (const s of level.spawns) {
    if (!rooms.has(s.room) || s.elite || s.kind === 'understudy' || s.pack === level.point?.pack)
      required.add(s.pack);
    rooms.add(s.room);
  }
  const main: Spawn[] = [];
  const extra = new Map<number, Spawn[]>();
  for (const s of level.spawns) {
    if (required.has(s.pack)) main.push(s);
    else {
      const pack = extra.get(s.pack);
      if (pack) pack.push(s);
      else extra.set(s.pack, [s]);
    }
  }
  const target =
    playerLevel <= 5
      ? CAMPAIGN_DENSITY.opening
      : playerLevel <= 10
        ? CAMPAIGN_DENSITY.middle
        : CAMPAIGN_DENSITY.full;
  for (const pack of extra.values()) {
    if (main.length >= target) break;
    main.push(...pack);
  }
  return main;
}
