/**
 * Where the pictures hang: a pure function of the level. Screens on brackets in front of a straight piece of wall
 * that the resting camera sees from the front, and one sign under the far beam of the exit gate. Nobody bumps into
 * them; the level, the paths and the minimap know nothing of them.
 */
import { hexToWorld, worldToHex } from '../../../../sim/core';
import { type Level, Tile } from '../../../../sim/level';
import type { Disc, Spot } from '../litter/ground';
import { seedOf, viewRng } from '../rng';

/** Metres. */
export const PLACES = {
  width: 2.3,
  height: 1.3,
  /** Middle of a screen above the floor. */
  middle: 1.72,
  most: 14,
  apart: 11,
  /** Kept free around gates, stations, drops and hazards, beside their own size. */
  clear: 1.4,
  /** The wall may jump back this far behind a screen: one tooth of its zigzag. */
  zigzag: 0.62,
  /** Lamps on the wall would wash a screen out. */
  lamp: 1.9,
  sign: { width: 2.42, height: 0.52, middle: 2.72, beam: 1.18 },
} as const;

export interface PicturePlace extends Spot {
  /** Middle of the glass. */
  readonly y: number;
  /** Turn around the upright axis; 0 looks along +z. */
  readonly yaw: number;
  /** How far the glass leans back, towards the camera above. */
  readonly lean: number;
  readonly width: number;
  readonly height: number;
  readonly kind: 'screen' | 'sign';
}

/** The ways a wall can face so that the resting camera, in the south-east, sees it from the front. */
const YAWS = [Math.PI / 6, Math.PI / 3, 0, Math.PI / 2] as const;
const STEP = 0.08;
const LEAN = 0.2;

const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

function isOpen(level: Level, x: number, z: number): boolean {
  const { col, row } = worldToHex(x, z);
  return (
    col >= 0 && row >= 0 && col < level.w && row < level.h && level.tiles[row * level.w + col] === Tile.FLOOR
  );
}

/** The screen before the wall behind `from`, or null where the wall is not straight, or too near to look at. */
function against(level: Level, from: Spot, yaw: number): PicturePlace | null {
  const { width, height, middle, zigzag } = PLACES;
  const [ox, oz] = [Math.sin(yaw), Math.cos(yaw)];
  let ridge = Number.POSITIVE_INFINITY;
  let hollow = 0;
  for (let i = 0; i <= 12; i++) {
    const side = (i / 12 - 0.5) * (width + 0.3);
    const [x, z] = [from.x + oz * side, from.z - ox * side];
    if (!isOpen(level, x + ox * 0.5, z + oz * 0.5)) return null;
    let deep = -0.5;
    while (deep < 1.9 && isOpen(level, x - ox * deep, z - oz * deep)) deep += STEP;
    if (deep >= 1.9) return null;
    ridge = Math.min(ridge, deep);
    hollow = Math.max(hollow, deep);
  }
  if (hollow - ridge > zigzag) return null;
  const [x, z] = [from.x - ox * (ridge - 0.3), from.z - oz * (ridge - 0.3)];
  for (const side of [-0.45 * width, 0, 0.45 * width]) {
    const sx = x + oz * side,
      sz = z - ox * side;
    if (!isOpen(level, sx + ox * 0.9, sz + oz * 0.9) || isOpen(level, sx - ox, sz - oz)) return null;
  }
  // Room to stand in front of it, not the far side of a slit.
  for (const ahead of [0.9, 1.8, 2.8]) if (!isOpen(level, x + ox * ahead, z + oz * ahead)) return null;
  return { x, z, y: middle, yaw, lean: LEAN, width, height, kind: 'screen' };
}

/** `keep`: what the player uses or must avoid. `taken`: fittings that hang on the walls already. */
export function placeScreens(level: Level, keep: readonly Disc[], taken: readonly Spot[]): PicturePlace[] {
  const { width, apart, clear, lamp, most } = PLACES;
  const cells: Spot[] = [];
  for (let i = 0; i < level.tiles.length; i++) {
    if (level.tiles[i] !== Tile.FLOOR) continue;
    const at = hexToWorld(i % level.w, Math.floor(i / level.w));
    // Only cells with a wall towards the north or the west can carry one.
    if (!isOpen(level, at.x, at.z - 1.9) || !isOpen(level, at.x - 1.9, at.z)) cells.push(at);
  }
  const random = viewRng(seedOf(level.seed, level.depth, 0x91c7));
  const order = cells.map((at) => ({ at, rank: random() })).sort((a, b) => a.rank - b.rank);
  // The first thing the player sees, and the room of the gate, come first.
  const near = (goal: Spot) => (c: { at: Spot }) => far(c.at, goal) < 11;
  const queue = [...order.filter(near(level.start)), ...order.filter(near(level.exit)), ...order];
  const half = width / 2;
  const places: PicturePlace[] = [];
  for (const { at } of queue) {
    if (places.length >= most) break;
    if (places.some((p) => far(p, at) < apart - 2)) continue;
    for (const yaw of YAWS) {
      const s = against(level, at, yaw);
      if (!s || places.some((p) => far(p, s) < apart)) continue;
      if (keep.some((d) => far(d, s) < d.radius + clear)) continue;
      if ([...level.props, ...taken].some((p) => far(p, s) < half + 0.45)) continue;
      if (level.lights.some((l) => far(l, s) < lamp)) continue;
      places.push(s);
      break;
    }
  }
  return places;
}

/** Under the beam of the exit gate that lies behind the player's way in, turned to the resting camera. */
export function gateSign(level: Level): PicturePlace | null {
  const exit = level.stations.find((s) => s.kind === 'exit');
  if (!exit) return null;
  const { width, height, middle, beam } = PLACES.sign;
  const turn = (exit.rot * Math.PI) / 2;
  // Two beams face each other: the one whose inner side looks to the camera.
  const yaw = Math.sin(turn) + Math.cos(turn) > 0 ? turn : turn + Math.PI;
  return {
    x: exit.x - Math.sin(yaw) * beam,
    z: exit.z - Math.cos(yaw) * beam,
    y: middle,
    yaw,
    lean: LEAN * 1.6,
    width,
    height,
    kind: 'sign',
  };
}
