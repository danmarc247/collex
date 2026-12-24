import { worldToHex } from '../../sim/core';
import type { Sim } from '../../sim/world/sim';
import { resolveLightWalls } from '../view/level/stations/lightWall';
import { resolveTileset } from '../view/level/tilesets';

/** In front of the first light wall, on the floor of its room. */
export function spotBeforeLightWall(sim: Sim): { x: number; z: number } {
  const { level, nav } = sim;
  const wall = resolveLightWalls(level, resolveTileset(level).id)[0];
  if (!wall) throw Error('Missing review light wall');
  for (let d = wall.toFloor + 3; d > wall.toFloor; d -= 0.25) {
    const at = { x: wall.x + wall.nx * d, z: wall.z + wall.nz * d };
    const { col, row } = worldToHex(at.x, at.z);
    if (nav.walk[row * nav.w + col]) return at;
  }
  throw Error('Missing review place');
}
