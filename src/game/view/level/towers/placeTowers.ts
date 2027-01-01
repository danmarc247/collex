/** Where the towers of a level stand. Drawing only, with a random stream of its own from the seed of the level. */
import { HEX_R, hexWorldBounds } from '../../../../sim/core';
import type { Level } from '../../../../sim/level';
import { CAMERA } from '../../../camera';
import { seedOf, type ViewRng, viewRng } from '../rng';
import { isOpen } from '../roots/sites';
import { type Floor, floorBehind, floorDistance, floorOf, type Post, sightCut } from './sightLine';
import { MASS_PARTS, type PartName, TOWER_PARTS, type TowerPart, type TowerRow } from './towerTable';

/** Width of a part before it is stretched, in metres. */
export const PART_WIDTH = 4.4;
/** Half the width of one half of the great mass, and half its depth, in metres. */
const MASS = { half: 4.4, deep: 3.8 } as const;
/** Metres between a tower and the walkable ground. */
export const APART = 0.7;
const TRIANGLES = 25_000;
const OPEN = 0.35;
/** Free metres around the places that are taken first. */
const WANTED = 2.8;
/** Direction from the player to the camera when a Zone starts. */
const TOWARDS_CAMERA = Math.SQRT1_2;

export interface Tower extends Post {
  readonly part: PartName;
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

/** Share of the directions in which nothing walkable lies near: high at the rim, low between two rooms. */
function openness(level: Level, x: number, z: number): number {
  let clear = 0;
  for (let a = 0; a < 16; a++) {
    const [sx, sz] = [Math.sin((a * Math.PI) / 8), Math.cos((a * Math.PI) / 8)];
    let free = true;
    for (let d = 1; d <= 12 && free; d++) free = !isOpen(level, x + sx * d, z + sz * d);
    if (free) clear++;
  }
  return clear / 16;
}

/** Whether the great mass may stand here: no floor below its foot, which lies `yaw` turned. */
function massFits(floor: Floor, x: number, z: number, yaw: number, size: number): boolean {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const wide = MASS.half * 2 * size + APART + HEX_R;
  const deep = MASS.deep * size + APART + HEX_R;
  for (let i = 0; i < floor.x.length; i++) {
    const [dx, dz] = [(floor.x[i] as number) - x, (floor.z[i] as number) - z];
    if (Math.abs(dx * c - dz * s) < wide && Math.abs(dx * s + dz * c) < deep) return false;
  }
  return true;
}

/** Share of the ground before the gate from which the picture of the first camera shows a tall part of it. */
function massShown(level: Level, floor: Floor, halves: readonly Tower[]): number {
  const behind = halves.map((h) => floorBehind(floor, h));
  const flat = Math.cos(CAMERA.pitch) * CAMERA.distance * TOWARDS_CAMERA;
  let shown = 0;
  let all = 0;
  for (let i = 0; i < floor.x.length; i += 7) {
    const [x, z] = [floor.x[i] as number, floor.z[i] as number];
    if (Math.hypot(x - level.exit.x, z - level.exit.z) > 14) continue;
    const eye = { x: x + flat, y: Math.sin(CAMERA.pitch) * CAMERA.distance, z: z + flat };
    halves.forEach((h, k) => {
      all++;
      if (sightCut(h, behind[k] as Float32Array, eye, { x, z }) < 6) return;
      // Right and depth in the picture; the upper half of a picture ends about 5 m behind the player.
      const right = (h.x - x - (h.z - z)) * TOWARDS_CAMERA;
      const back = -(h.x - x + (h.z - z)) * TOWARDS_CAMERA;
      if (Math.abs(right) < 13 + back * 0.5 && back < 9 && back > -5) shown++;
    });
  }
  return all ? shown / all : 0;
}

/** The one mass: right behind a wall near the gate, where the way to the gate shows it best. */
export function placeMass(level: Level, floor: Floor, size: number): Tower[] {
  if (size <= 0) return [];
  // Narrow the footprint in dense layouts while keeping the landmark tall.
  for (const width of [size, size * 0.72, size * 0.48, size * 0.3]) {
    const pair = findMass(level, floor, width, size);
    if (pair.length) return pair;
  }
  return [];
}

function findMass(level: Level, floor: Floor, size: number, height: number): Tower[] {
  let best: Tower[] = [];
  let most = -1;
  for (let a = 0; a < 24; a++) {
    const [sx, sz] = [Math.sin((a * Math.PI) / 12), Math.cos((a * Math.PI) / 12)];
    const yaw = Math.atan2(-sx, -sz);
    for (let d = 5; d * d + (MASS.half * size) ** 2 < 900; d += 0.8) {
      const [x, z] = [level.exit.x + sx * d, level.exit.z + sz * d];
      if (!massFits(floor, x, z, yaw, size)) continue;
      const halves = MASS_PARTS.map((part, k): Tower => {
        const off = (k ? 1 : -1) * MASS.half * size;
        return {
          part,
          x: x + Math.cos(yaw) * off,
          z: z - Math.sin(yaw) * off,
          radius: Math.hypot(MASS.half, MASS.deep) * size,
          yaw,
          wide: size,
          tall: height,
        };
      });
      const score = massShown(level, floor, halves) - d * 0.004;
      if (score > most) {
        most = score;
        best = halves;
      }
      break;
    }
  }
  return best;
}

/** @param triangles of each part; together the towers never have more than the limit */
export function placeTowers(
  level: Level,
  row: TowerRow,
  triangles: Readonly<Record<PartName, number>>,
  floor = floorOf(level),
): Tower[] {
  const rng = viewRng(seedOf(level.seed, level.depth, 7717));
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const out = placeMass(level, floor, row.mass);
  const spots: { x: number; z: number; gap: number; turn: number }[] = [];
  for (let z = -row.reach; z < worldH + row.reach; z += row.spacing / 2)
    for (let x = -row.reach; x < worldW + row.reach; x += row.spacing / 2) {
      const [px, pz] = [x + rng() * row.spacing * 0.4, z + rng() * row.spacing * 0.4];
      const gap = floorDistance(floor, px, pz) - APART;
      // Between two rooms a tower would have to end below the walls nearly always.
      if (gap >= row.width[0] / 2 && gap <= row.reach && openness(level, px, pz) >= OPEN)
        spots.push({ x: px, z: pz, gap, turn: Math.abs(gap - WANTED) + rng() * 2 });
    }
  // Broad towers close to the ground count most, slim ones fill what is left between them.
  spots.sort((a, b) => a.turn - b.turn);
  let left = TRIANGLES - out.reduce((sum, t) => sum + triangles[t.part], 0);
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
