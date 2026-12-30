/** Which wall faces something grows into: beside the service fittings, and behind a landmark that stands at a wall. */
import {
  HEX_APOTHEM,
  HEX_DIRS,
  HEX_EDGE_NX,
  HEX_EDGE_NZ,
  hexToWorld,
  worldToHex,
} from '../../../../sim/core';
import { cellIndex, type Level, Tile } from '../../../../sim/level';

export interface Spot {
  readonly x: number;
  readonly z: number;
}

export interface Disc extends Spot {
  readonly radius: number;
}

/** A place on a wall: on the floor right before the middle of the face, +z of the piece away from the wall. */
export interface Face extends Spot {
  readonly yaw: number;
}

/** Metres kept free around stations, gates, drops and hazards. */
export const CLEAR = 0.9;
/** Metres between a fitting and the growth beside it. */
const BESIDE = { least: 0.45, most: 1.7 } as const;

export function isOpen(level: Level, x: number, z: number): boolean {
  const { col, row } = worldToHex(x, z);
  if (col < 0 || row < 0 || col >= level.w || row >= level.h) return false;
  return level.tiles[cellIndex(level, col, row)] === Tile.FLOOR;
}

const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Wall faces around a point, the nearest first. */
function facesAround(level: Level, at: Spot): Face[] {
  const { col, row } = worldToHex(at.x, at.z);
  const found: Face[] = [];
  for (let r = row - 2; r <= row + 2; r++) {
    for (let c = col - 2; c <= col + 2; c++) {
      const cell = hexToWorld(c, r);
      if (!isOpen(level, cell.x, cell.z)) continue;
      (HEX_DIRS[r & 1] ?? []).forEach(([dc, dr], d) => {
        const wall = hexToWorld(c + dc, r + dr);
        if (isOpen(level, wall.x, wall.z)) return;
        const [nx, nz] = [HEX_EDGE_NX[d] as number, HEX_EDGE_NZ[d] as number];
        found.push({
          x: cell.x + nx * HEX_APOTHEM,
          z: cell.z + nz * HEX_APOTHEM,
          yaw: Math.atan2(-nx, -nz),
        });
      });
    }
  }
  return found.sort((a, b) => far(a, at) - far(b, at));
}

/** One face beside every fitting, and the two nearest behind a landmark. Never the same face twice. */
export function growthSites(
  level: Level,
  fittings: readonly Spot[],
  landmark: Spot | null,
  keep: readonly Disc[],
): Face[] {
  const chosen: Face[] = [];
  const free = (f: Face) =>
    keep.every((d) => far(d, f) >= d.radius + CLEAR) &&
    level.props.every((p) => far(p, f) >= 0.5) &&
    chosen.every((c) => far(c, f) > 0.4);
  const take = (at: Spot, least: number, most: number, count: number) => {
    const faces = facesAround(level, at).filter((f) => far(f, at) >= least && far(f, at) <= most);
    for (let i = 0; i < count; i++) {
      const face = faces.find(free);
      if (face) chosen.push(face);
    }
  };
  for (const f of fittings) take(f, BESIDE.least, BESIDE.most, 1);
  if (landmark) take(landmark, 0, BESIDE.most, 2);
  return chosen;
}
