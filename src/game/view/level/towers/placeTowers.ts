/** Where the towers of a level stand. Drawing only, with a random stream of its own from the seed of the level. */
import { hexWorldBounds } from '../../../../sim/core';
import type { Level } from '../../../../sim/level';
import { seedOf, type ViewRng, viewRng } from '../rng';
import { type Floor, floorDistance, floorOf, type Post } from './sightLine';
import { TOWER_PARTS, type TowerPart, type TowerRow } from './towerTable';

/** Width of a part before it is stretched, and the half diagonal of the great mass, in metres. */
export const PART_WIDTH = 4.4;
export const MASS_RADIUS = 9.7;
/** Metres between a tower and the walkable ground. */
export const APART = 0.7;
const TRIANGLES = 25_000;
/** Direction from the player to the camera when a Zone starts. */
const TOWARDS_CAMERA = Math.SQRT1_2;

export interface Tower extends Post {
  readonly part: TowerPart | 'mass';
  readonly yaw: number;
  readonly wide: number;
  readonly tall: number;
}

function pick(row: TowerRow, rng: ViewRng, room: number): TowerPart {
  // Slim places take what is slim by nature.
  const options = TOWER_PARTS.filter((p) => room > 1.7 || p === 'strokes' || p === 'duct' || p === 'stump');
  let left = rng() * options.reduce((sum, p) => sum + (row.parts[p] ?? 0), 0);
  for (const p of options) {
    left -= row.parts[p] ?? 0;
    if (left <= 0 && row.parts[p]) return p;
  }
  return 'strokes';
}

/** The one mass: as near to the gate as it fits, and behind it for the camera a Zone starts with. */
function placeMass(level: Level, floor: Floor, size: number): Tower | null {
  if (size <= 0) return null;
  const radius = MASS_RADIUS * size;
  let best: { x: number; z: number; cost: number } | null = null;
  for (let a = 0; a < 48; a++) {
    for (let d = radius + 2; d < 42; d += 1) {
      const [sx, sz] = [Math.sin((a * Math.PI) / 24), Math.cos((a * Math.PI) / 24)];
      const cost = d + 9 * (sx + sz) * TOWARDS_CAMERA;
      if (best && cost >= best.cost) continue;
      const [x, z] = [level.exit.x + sx * d, level.exit.z + sz * d];
      if (floorDistance(floor, x, z) >= radius + APART) best = { x, z, cost };
    }
  }
  if (!best) return null;
  const yaw = Math.atan2(level.exit.x - best.x, level.exit.z - best.z);
  return { part: 'mass', x: best.x, z: best.z, radius, yaw, wide: size, tall: size };
}

/** @param triangles of each part; together the towers never have more than the limit */
export function placeTowers(
  level: Level,
  row: TowerRow,
  triangles: Readonly<Record<TowerPart | 'mass', number>>,
  floor = floorOf(level),
): Tower[] {
  const rng = viewRng(seedOf(level.seed, level.depth, 7717));
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const mass = placeMass(level, floor, row.mass);
  const spots: { x: number; z: number; gap: number }[] = [];
  for (let z = -row.reach; z < worldH + row.reach; z += row.spacing / 2)
    for (let x = -row.reach; x < worldW + row.reach; x += row.spacing / 2) {
      const [px, pz] = [x + rng() * row.spacing * 0.4, z + rng() * row.spacing * 0.4];
      const gap = floorDistance(floor, px, pz) - APART;
      if (gap >= row.width[0] / 2 && gap <= row.reach) spots.push({ x: px, z: pz, gap });
    }
  // Towers next to the ground count most, so they come first when triangles run out.
  spots.sort((a, b) => a.gap - b.gap);
  const out: Tower[] = mass ? [mass] : [];
  let left = TRIANGLES - (mass ? triangles.mass : 0);
  for (const { x, z, gap } of spots) {
    const [least, most] = row.width;
    // `gap` is the free radius; a square foot reaches out by its diagonal.
    const width = Math.min(most, gap * Math.SQRT2, least + (most - least) * rng() ** 1.6 + 0.4);
    const radius = (width / 2) * Math.SQRT2;
    if (width < least || radius > gap) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < Math.max(row.spacing, (t.radius + radius) * 0.8)))
      continue;
    const part = pick(row, rng, width / 2);
    if (triangles[part] > left) break;
    left -= triangles[part];
    const [low, high] = row.tall;
    const tall = low + (high - low) * rng();
    out.push({
      part,
      x,
      z,
      radius,
      yaw: Math.floor(rng() * 4) * (Math.PI / 2),
      wide: width / PART_WIDTH,
      tall,
    });
  }
  return out;
}
