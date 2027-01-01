/**
 * How high a tower may be so that it hides no walkable ground: up to the line from the camera to the first
 * floor behind it. The camera turns, tilts and zooms, so the height is worked out for the camera of each frame.
 */
import { HEX_R, hexToWorld } from '../../../../sim/core';
import { cellIndex, type Level, Tile } from '../../../../sim/level';

/** Directions around a tower for which the distance to the floor is known. */
export const DIRECTIONS = 48;
const TURN = Math.PI * 2;
const SLICE = TURN / DIRECTIONS;
/** Height of the part of the player that stays in sight, in metres: where the camera looks. */
export const SIGHT = 0.9;
/** Floor farther behind a tower than this is out of every picture. */
const FAR = 70;

export interface Post {
  readonly x: number;
  readonly z: number;
  /** Radius of the circle around its foot. */
  readonly radius: number;
}

export interface Floor {
  readonly x: Float32Array;
  readonly z: Float32Array;
}

export function floorOf(level: Level): Floor {
  const x: number[] = [];
  const z: number[] = [];
  for (let row = 0; row < level.h; row++)
    for (let col = 0; col < level.w; col++) {
      if (level.tiles[cellIndex(level, col, row)] !== Tile.FLOOR) continue;
      const at = hexToWorld(col, row);
      x.push(at.x);
      z.push(at.z);
    }
  return { x: Float32Array.from(x), z: Float32Array.from(z) };
}

/** Metres from a place to the nearest edge of the floor. */
export function floorDistance(floor: Floor, x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < floor.x.length; i++) {
    const dx = (floor.x[i] as number) - x;
    const dz = (floor.z[i] as number) - z;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best) - HEX_R;
}

/**
 * Metres to the first floor behind a post per direction, for its whole width. Each value also holds for
 * the directions up to its neighbours, so a mix of two of them is never too long.
 */
export function floorBehind(floor: Floor, post: Post): Float32Array {
  const out = new Float32Array(DIRECTIONS).fill(FAR);
  for (let i = 0; i < floor.x.length; i++) {
    const dx = (floor.x[i] as number) - post.x;
    const dz = (floor.z[i] as number) - post.z;
    const d = Math.hypot(dx, dz);
    if (d - HEX_R >= FAR) continue;
    // The bounding disc can contain ground beside a rectangular corner.
    const spread = d <= post.radius + HEX_R ? Math.PI : Math.asin((post.radius + HEX_R) / d) + SLICE;
    const angle = Math.atan2(dx, dz);
    const last = Math.floor((angle + spread) / SLICE);
    for (let k = Math.ceil((angle - spread) / SLICE); k <= last; k++) {
      const slot = ((k % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
      if (d - HEX_R < (out[slot] as number)) out[slot] = d - HEX_R;
    }
  }
  return out;
}

/** Metres to the floor in a direction given in slices, between two known ones. */
function behindAt(behind: Float32Array, turn: number): number {
  const k = Math.floor(turn);
  const a = behind[((k % DIRECTIONS) + DIRECTIONS) % DIRECTIONS] as number;
  const b = behind[(((k + 1) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS] as number;
  return a + (b - a) * (turn - k);
}

/**
 * Ground farther from the camera than this multiple of the distance to the player lies at the upper edge of the
 * picture or outside. Towers may stand before it: they never come between the camera and the player there.
 */
const PICTURE = [2.1, 2.5] as const;

/** Height in metres at which the tower ends for a camera at this place that looks at `focus`. */
export function sightCut(
  post: Post,
  behind: Float32Array,
  eye: { readonly x: number; readonly y: number; readonly z: number },
  focus: { readonly x: number; readonly z: number },
): number {
  const dx = post.x - eye.x;
  const dz = post.z - eye.z;
  const away = Math.hypot(dx, dz);
  // A tower fully behind the player cannot cover them. Keep its roof fixed as they walk.
  const forward = (post.x - focus.x) * (eye.x - focus.x) + (post.z - focus.z) * (eye.z - focus.z);
  if (forward <= -post.radius * Math.hypot(eye.x - focus.x, eye.z - focus.z)) return 100;
  // All directions in which the camera sees some part of the tower: many when it hangs right above it.
  const turn = Math.atan2(dx, dz) / SLICE;
  const wide = (away > post.radius ? Math.asin(post.radius / away) : Math.PI) / SLICE;
  let floor = Math.min(behindAt(behind, turn - wide), behindAt(behind, turn + wide));
  for (let k = Math.ceil(turn - wide); k <= turn + wide; k++)
    floor = Math.min(floor, behind[((k % DIRECTIONS) + DIRECTIONS) % DIRECTIONS] as number);
  const cut = SIGHT + ((eye.y - SIGHT) * Math.max(0, floor - post.radius)) / (away + floor);
  const flat = Math.max(1, Math.hypot(focus.x - eye.x, focus.z - eye.z));
  // A camera right above has its player less than the width of the tower away from it.
  const edge = Math.max(flat * PICTURE[0], flat + 2 * post.radius);
  const out = Math.min(1, Math.max(0, (away + floor - edge) / (flat * (PICTURE[1] - PICTURE[0]))));
  const roof = cut + Math.max(0, eye.y - cut) * out;
  // A wide corner may graze the actual view ray before the sampled floor suggests.
  // Limit it by the near edge of the post, blending away just outside the ray.
  const side = Math.abs(dx * (eye.z - focus.z) - dz * (eye.x - focus.x)) / flat;
  const gap = side - post.radius;
  if (floor === FAR || gap >= 1 || forward / flat - post.radius >= flat) return roof;
  const near = Math.max(0, forward / flat - post.radius);
  const limit = SIGHT + ((eye.y - SIGHT) * near) / flat;
  return roof - Math.max(0, roof - limit) * (1 - Math.max(0, gap));
}
