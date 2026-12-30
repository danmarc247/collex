/** The elites of a floor whose place a rival may take. */
import { isAmbush, type Level, roomAt, routeRooms, type Spawn, unsafeSpawn } from '../../level';
import type { NavGrid } from '../../world/nav';
import { cellAt } from '../../world/nav';

export interface Candidate {
  /** Place among the enemies the floor starts with. */
  readonly index: number;
  readonly spawn: Spawn;
}

/** Rooms that a player crosses on the way from the start to the exit. */
function clearPath(level: Level): ReadonlySet<number> {
  const from = roomAt(level.rooms, level.start.x, level.start.z);
  const to = roomAt(level.rooms, level.exit.x, level.exit.z);
  if (!from || !to) return new Set();
  const count = Math.max(...level.rooms.map((room) => room.id)) + 1;
  return new Set(routeRooms(count, level.links, from.id, to.id));
}

/**
 * Elites the floor itself placed, on the clear path and out of sight of the start. An elite with a support
 * role keeps it, a boss stays a boss, and an elite of a contract stays the ordinary enemy it is paid as.
 */
export function inspectorCandidates(level: Level, nav: NavGrid): Candidate[] {
  const path = clearPath(level);
  return level.spawns
    .filter((spawn) => !isAmbush(level, spawn))
    .map((spawn, index) => ({ spawn, index }))
    .filter(
      ({ spawn }) =>
        spawn.elite &&
        !spawn.contractElite &&
        !spawn.support &&
        spawn.kind !== 'understudy' &&
        spawn.pack !== level.point?.pack &&
        path.has(spawn.room) &&
        nav.walk[cellAt(nav, spawn.x, spawn.z)] === 1 &&
        !unsafeSpawn(level, spawn, level.start),
    );
}
