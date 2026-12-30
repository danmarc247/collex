/**
 * How far the hanging parts of one figure are behind its body. Four springs follow the hips, the chest and both
 * forearms, in place and in turn; the vertex shader bends every part by its own share (weights.ts,
 * ../jointedBatch.ts). So a figure costs a few dozen multiplications, however many strips it wears.
 */
import type * as THREE from 'three/webgpu';
import { Spring } from '../reactions/spring';
import { CLASS, CLASSES } from './weights';

/** Two texels a class: a shift, and a turn around the middle of the world. The fourth numbers are free. */
export const LAG_TEXELS = CLASSES * 2;
const FLOATS = LAG_TEXELS * 4;

const SPRINGS: Readonly<Record<number, Spring>> = {
  [CLASS.soft]: new Spring(1.7, 0.26),
  [CLASS.stiff]: new Spring(4.6, 0.16),
  [CLASS.armL]: new Spring(5.4, 0.18),
  [CLASS.armR]: new Spring(5.4, 0.18),
};
/**
 * Panes of glass on wires. Each class answers later than the one before, and hardly swings back: seen together the slices
 * of the body arrive one after the other.
 */
const PANES: Readonly<Record<number, Spring>> = {
  [CLASS.soft]: new Spring(0.95, 0.42),
  [CLASS.stiff]: new Spring(1.7, 0.4),
  [CLASS.armL]: new Spring(2.3, 0.34),
  [CLASS.armR]: new Spring(2, 0.34),
};
const OF_KIT: Readonly<Record<string, typeof SPRINGS>> = { gallery_usher: PANES };

/** Metres and radians that a part may be off its place. */
const MOST = { shift: 0.3, turn: 0.55 } as const;
/** A body that is farther than this (m) from where it was has been set there, not moved. */
const JUMP = 1.5;
/** A longer time (s) between two looks counts as this one. */
const GAP = 0.25;
/** From here on (m) the parts come to rest, and beyond the second number nothing is computed. */
const FADES = [22, 28] as const;

/** Shared, used within one call: time and fade of a look, speeds of a bone, shares of its two vectors. */
const _now = new Float64Array(2);
const _speeds = new Float64Array(6);
const _share = new Float64Array(2);

export class Lag {
  /** For the table of the batch. */
  readonly out = new Float32Array(FLOATS);
  /** Per class: shift x y z, turn x y z, place and speed each. */
  private readonly state = new Float64Array(CLASSES * 12);
  /** Per class: place, then the three axes, as they were. */
  private readonly was = new Float64Array(CLASSES * 12);
  /** When it looked last. In an array, so that no number is boxed. */
  private readonly time = new Float64Array(1).fill(Number.NaN);
  private quiet = true;
  private readonly springs: typeof SPRINGS;

  /** `bones`: what each class follows, null where the figure has none. World matrices must be current. */
  constructor(
    private readonly bones: readonly (THREE.Matrix4 | null)[],
    kit: string | null = null,
  ) {
    this.springs = (kit && OF_KIT[kit]) || SPRINGS;
  }

  /** Looks at the bones again at `time`. */
  follow(time: number, dist2: number, calm: boolean): void {
    const dt = Math.min(GAP, time - (this.time[0] as number));
    this.time[0] = time;
    if (calm || dist2 > FADES[1] * FADES[1] || !(dt >= 0)) {
      this.rest();
      return;
    }
    if (dt === 0) return;
    const fade = Math.min(1, Math.max(0, (FADES[1] - Math.sqrt(dist2)) / (FADES[1] - FADES[0])));
    _now[0] = dt;
    _now[1] = fade;
    for (let c = 0; c < CLASSES; c++) {
      const bone = this.bones[c];
      if (bone) this.trail(c, bone.elements);
    }
    this.quiet = false;
  }

  /** No lag, and the next look starts from where the body is then. */
  rest(): void {
    if (this.quiet) return;
    this.state.fill(0);
    this.out.fill(0);
    this.was.fill(0);
    this.quiet = true;
  }

  private trail(c: number, e: readonly number[] | Float32Array | Float64Array): void {
    const dt = _now[0] as number;
    const fade = _now[1] as number;
    const { state, was, out } = this;
    const o = c * 12;
    const ex = e[0] as number;
    const ey = e[1] as number;
    const ez = e[2] as number;
    const size = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
    const x = e[12] as number;
    const y = e[13] as number;
    const z = e[14] as number;
    const known = was[o + 3] !== 0 || was[o + 4] !== 0 || was[o + 5] !== 0;
    const dx = x - (was[o] as number);
    const dy = y - (was[o + 1] as number);
    const dz = z - (was[o + 2] as number);
    // The turn since the last look: half the sum of the cross products of the old and the new axes.
    let rx = 0;
    let ry = 0;
    let rz = 0;
    for (let a = 0; a < 3; a++) {
      const w = o + 3 + a * 3;
      const nx = e[a * 4] as number;
      const ny = e[a * 4 + 1] as number;
      const nz = e[a * 4 + 2] as number;
      const ox = was[w] as number;
      const oy = was[w + 1] as number;
      const oz = was[w + 2] as number;
      rx += (oy * nz - oz * ny) / size / 2;
      ry += (oz * nx - ox * nz) / size / 2;
      rz += (ox * ny - oy * nx) / size / 2;
      was[w] = nx / size;
      was[w + 1] = ny / size;
      was[w + 2] = nz / size;
    }
    was[o] = x;
    was[o + 1] = y;
    was[o + 2] = z;
    if (!known || dx * dx + dy * dy + dz * dz > JUMP * JUMP) {
      state.fill(0, o, o + 12);
      out.fill(0, c * 8, c * 8 + 8);
      return;
    }
    const spring = (this.springs[c] as Spring).step(dt);
    _speeds[0] = dx / dt;
    _speeds[1] = dy / dt;
    _speeds[2] = dz / dt;
    _speeds[3] = rx / dt;
    _speeds[4] = ry / dt;
    _speeds[5] = rz / dt;
    spring.trail(state, o, 6, _speeds);
    within(state, o, 0);
    within(state, o + 6, 1);
    const shift = fade * (_share[0] as number);
    const turn = fade * (_share[1] as number);
    const tx = (state[o + 6] as number) * turn;
    const ty = (state[o + 8] as number) * turn;
    const tz = (state[o + 10] as number) * turn;
    const at = c * 8;
    // The turn is around the joint; the shader turns around the middle of the world.
    out[at] = (state[o] as number) * shift - (ty * z - tz * y);
    out[at + 1] = (state[o + 2] as number) * shift - (tz * x - tx * z);
    out[at + 2] = (state[o + 4] as number) * shift - (tx * y - ty * x);
    out[at + 4] = tx;
    out[at + 5] = ty;
    out[at + 6] = tz;
  }
}

/** Writes to `_share` the factor that keeps the vector at `at` below its limit: free near 0, never past it. */
function within(state: Float64Array, at: number, which: 0 | 1): void {
  const x = state[at] as number;
  const y = state[at + 2] as number;
  const z = state[at + 4] as number;
  const long = Math.sqrt(x * x + y * y + z * z);
  const most = which ? MOST.turn : MOST.shift;
  _share[which] = long < 1e-9 ? 1 : (most * Math.tanh(long / most)) / long;
}
