/**
 * The optional side room of a replayed Zone: one breach, defence or salvage a short walk from the last pack
 * of the way. It takes its enemies from the packs the floor already has and never stands on the way itself.
 */
import { createRng, deriveSeed, HEX_W } from '../../core';
import { createFloorCells, type FloorCells } from '../floorCells';
import { freePacks, sideRooms, turnFromWall, withPoint } from '../pointsOfInterest';
import type { Level, Spawn } from '../schema';

export const SIDE_ROOM_KINDS = ['breach', 'defence', 'salvage'] as const;

/** Longest walk between the last pack and the side room, in metres. */
export const SIDE_ROOM_WALK = 25;

/** How many packs, counted back from the exit, may be the one beside it. */
const LAST_PACKS = 8;

/** Movable packs in the order of their walk to the exit: the last ones a player meets come first. */
function lastPacks(level: Level, grid: FloorCells) {
  const toExit = grid.walk([grid.cellOf(level.exit)], level.w * level.h);
  const far = (members: readonly Spawn[]) =>
    Math.min(...members.map((s) => toExit.get(grid.cellOf(s)) ?? level.w * level.h));
  return freePacks(level)
    .map((p) => ({ ...p, steps: far(p.members) }))
    .sort((a, b) => a.steps - b.steps || a.pack - b.pack);
}

/** The floor with its side room, or the same floor when it has a point already or no place beside the way. */
export function placeSideRoom(level: Level): Level {
  if (level.point) return level;
  const grid = createFloorCells(level);
  const rooms = sideRooms(level, grid);
  const rng = createRng(deriveSeed(level.seed, `side-room:${level.depth}`));
  const kind = rng.pick(SIDE_ROOM_KINDS);
  // The room beside the way that is nearest to the end of the floor.
  for (const last of lastPacks(level, grid).slice(0, LAST_PACKS)) {
    const walk = grid.walk(last.members.map(grid.cellOf), Math.floor(SIDE_ROOM_WALK / HEX_W));
    const near = rooms
      .map(({ room, shown, spots }) => ({ room, shown, spots: spots.filter((cell) => walk.has(cell)) }))
      .filter(({ spots }) => spots.length > 0);
    if (near.length === 0) continue;
    // Where a wall would hide the point is the last choice.
    const open = near.filter((r) => r.shown);
    const { room, spots } = rng.pick(open.length > 0 ? open : near);
    const cell = rng.pick(spots);
    return withPoint(
      level,
      { kind, ...grid.at(cell), pack: last.pack, room: room.id },
      turnFromWall(level, cell),
      level.spawns,
    );
  }
  return level;
}
