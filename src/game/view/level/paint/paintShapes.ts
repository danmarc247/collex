/**
 * The shapes thrown paint takes, baked once per session as signed distance fields.
 *
 * A shape is a small grid in its own units: x runs along the throw, one unit is the radius of the
 * splash (or half the width of a stroke). `distance` is positive inside the paint. `tone` multiplies
 * the paint colour: knife ridges and bristle marks. The model is scraped oil paint (`ref-08`): flat
 * strokes with hard sides and torn ends, a pool dragged along by the blow, a few flung drops.
 * Baked from fixed seeds, so the same event always gives the same paint.
 */
import { type ViewRng, viewRng } from '../rng';

export interface PaintShape {
  readonly x0: number;
  readonly z0: number;
  readonly nx: number;
  readonly nz: number;
  /** Samples per unit. */
  readonly density: number;
  readonly distance: Float32Array;
  readonly tone: Float32Array;
}

export type PaintShapeKind = 'kill' | 'pool' | 'stroke' | 'foam';

const DENSITY = 18;
const VARIANTS: Record<PaintShapeKind, number> = { kill: 8, pool: 5, stroke: 3, foam: 3 };
const BOX: Record<PaintShapeKind, readonly [number, number, number, number]> = {
  kill: [-1.7, -1.7, 3.1, 1.7],
  pool: [-2.1, -2.1, 2.1, 2.1],
  stroke: [-7.4, -4.2, 7.4, 1.8],
  foam: [-1.7, -1.7, 1.7, 1.7],
};
/** Half length of a stroke in its own units. */
export const STROKE_HALF = 6;

type Field = (x: number, z: number) => number;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Smooth 1D noise in -1..1 from a small table of its own. */
function wave(rng: ViewRng): (t: number) => number {
  const table = Float32Array.from({ length: 64 }, () => rng() * 2 - 1);
  return (t) => {
    const i = Math.floor(t);
    return lerp(table[i & 63] as number, table[(i + 1) & 63] as number, smooth(t - i));
  };
}

/** Smooth 2D noise in -1..1. */
function cloud(rng: ViewRng): (x: number, z: number) => number {
  const table = Float32Array.from({ length: 1024 }, () => rng() * 2 - 1);
  const at = (i: number, j: number) => table[(j & 31) * 32 + (i & 31)] as number;
  return (x, z) => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const u = smooth(x - i);
    const v = smooth(z - j);
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
}

function ellipse(cx: number, cz: number, rx: number, rz: number, angle = 0): Field {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const small = Math.min(rx, rz);
  return (x, z) => {
    const u = ((x - cx) * c + (z - cz) * s) / rx;
    const v = (-(x - cx) * s + (z - cz) * c) / rz;
    return (1 - Math.hypot(u, v)) * small;
  };
}

/** A strand of paint: thick where it left the pool, thin at its end, closed by a drop. */
function strand(x0: number, z0: number, x1: number, z1: number, r0: number, r1: number): Field {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len2 = dx * dx + dz * dz;
  return (x, z) => {
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / len2));
    const bead = t > 0.86 ? 0.35 * r0 * smooth((t - 0.86) / 0.14) : 0;
    return lerp(r0, r1, Math.sqrt(t)) + bead - Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
  };
}

/** One pull of a palette knife: straight sides, an end torn into teeth where the paint ran out. */
function knife(cx: number, cz: number, half: number, width: number, angle: number, rng: ViewRng): Field {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const teeth = wave(rng);
  const fine = wave(rng);
  const side = wave(rng);
  return (x, z) => {
    const u = (x - cx) * c + (z - cz) * s;
    const v = -(x - cx) * s + (z - cz) * c;
    const w = width * (1 - 0.16 * (u / half)) + 0.035 * side(u * 3.1);
    const torn = 0.34 * teeth(v * 7 + 20) + 0.16 * fine(v * 17 + 40);
    const front = (half * (1 + torn) - u) * 0.75;
    const back = (u + half * (0.94 + 0.12 * teeth(v * 5))) * 0.9;
    return Math.min(w - Math.abs(v), front, back);
  };
}

/** A pool whose outline swells and pinches, most along the throw. */
function puddle(rx: number, rz: number, rough: number, rng: ViewRng): Field {
  const a1 = rng() * 7;
  const a2 = rng() * 7;
  const a3 = rng() * 7;
  const n = 3 + Math.floor(rng() * 3);
  return (x, z) => {
    const a = Math.atan2(z / rz, x / rx);
    const edge =
      1 +
      rough *
        (0.5 * Math.sin(a * 2 + a1) + 0.32 * Math.sin(a * n + a2) + 0.18 * Math.sin(a * (n * 2 + 3) + a3));
    return (edge - Math.hypot(x / rx, z / rz)) * Math.min(rx, rz) * 0.86;
  };
}

interface Recipe {
  add: Field[];
  /** Scrapes: paint taken away again by the knife. */
  cut: Field[];
  /** How far the whole outline wanders (units). */
  warp: number;
}

/** Where a pull runs dry it splits into hairs: gaps that open and widen from `from` to `to`. */
function runDry(from: number, to: number, density: number, most: number, rng: ViewRng): Field {
  const coarse = wave(rng);
  const fine = wave(rng);
  const start = wave(rng);
  return (x, z) => {
    const dry = (x - from - 0.5 * start(z * 2.3 + 9)) / (to - from);
    if (dry <= 0) return -9;
    const hair = 0.65 * coarse(z * density + 11) + 0.35 * fine(z * density * 2.3 + 0.35 * x + 5);
    return (hair - 1 + most * Math.min(1, dry)) / (density * 1.5);
  };
}

/** Fine spray, thrown forward in a cone; most drops are tiny and near. */
function spray(count: number, near: number, far: number, cone: number, size: number, rng: ViewRng): Field[] {
  return Array.from({ length: count }, () => {
    const a = (rng() + rng() - 1) * cone;
    const d = near + (far - near) * rng() ** 1.6;
    const r = size * (0.35 + 0.65 * rng() ** 3);
    return ellipse(Math.cos(a) * d, Math.sin(a) * d, r * (1.3 + rng()), r, a);
  });
}

function killRecipe(rng: ViewRng): Recipe {
  const side = rng() < 0.5 ? -1 : 1;
  const add = [
    puddle(0.8 + rng() * 0.15, 0.62 + rng() * 0.14, 0.2, rng),
    knife(0.55, side * 0.22, 1.0, 0.36, side * -0.12, rng),
    knife(0.2, -side * 0.4, 0.95, 0.25, side * 0.22 + (rng() - 0.5) * 0.3, rng),
    knife(-0.25, side * (0.5 + rng() * 0.15), 0.55, 0.16, side * 0.5, rng),
  ];
  const strands = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < strands; i++) {
    const a = ((i + rng()) / strands - 0.5) * 1.9;
    const reach = 1.05 + rng() ** 1.5 * (Math.abs(a) < 0.45 ? 1.25 : 0.45);
    const c = Math.cos(a);
    const s = Math.sin(a);
    add.push(strand(c * 0.35, s * 0.35, c * reach, s * reach * 0.9, 0.1 + rng() * 0.07, 0.018));
  }
  add.push(...spray(9, 1.15, 2.75, 0.75, 0.075, rng));
  return { add, cut: [runDry(0.1, 1.7, 6, 1.25, rng)], warp: 0.13 };
}

function poolRecipe(rng: ViewRng): Recipe {
  const add = [puddle(0.92, 0.76, 0.24, rng), knife(0.15, 0.1, 0.95, 0.34, (rng() - 0.5) * 0.9, rng)];
  const strands = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < strands; i++) {
    const a = ((i + rng() * 0.8) / strands) * Math.PI * 2;
    const reach = 0.95 + rng() * 0.45;
    add.push(strand(0, 0, Math.cos(a) * reach, Math.sin(a) * reach, 0.2, 0.02));
  }
  add.push(...spray(9, 1.15, 1.9, Math.PI, 0.09, rng));
  return { add, cut: [], warp: 0.14 };
}

/** The mark of a swing: a long bent pull, split near its end. */
function strokeRecipe(rng: ViewRng): Recipe {
  const bend: (f: Field) => Field = (f) => (x, z) => f(x, z + (x * x) / 17);
  const add = [
    bend(knife(-0.2, 0, STROKE_HALF * 0.86, 0.85, 0, rng)),
    bend(knife(0.7, 0.42, STROKE_HALF * 0.78, 0.4, 0.03, rng)),
    bend(knife(-0.6, -0.5, STROKE_HALF * 0.7, 0.34, -0.03, rng)),
  ];
  const drops = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < drops; i++) {
    const x = STROKE_HALF * (0.75 + rng() * 0.35);
    add.push(bend(ellipse(x, 0.7 + rng() * 0.7, 0.3, 0.15)));
  }
  return { add, cut: [bend(runDry(-3.5, 6.5, 2.4, 1.35, rng))], warp: 0.22 };
}

function foamRecipe(rng: ViewRng): Recipe {
  const add: Field[] = [];
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * 0.95;
    const r = 0.24 + rng() * 0.3;
    add.push(ellipse(Math.cos(a) * d, Math.sin(a) * d, r, r * (0.75 + rng() * 0.25), a));
  }
  return { add, cut: [], warp: 0.12 };
}

const RECIPE: Record<PaintShapeKind, (rng: ViewRng) => Recipe> = {
  kill: killRecipe,
  pool: poolRecipe,
  stroke: strokeRecipe,
  foam: foamRecipe,
};

function bake(kind: PaintShapeKind, seed: number): PaintShape {
  const rng = viewRng(seed);
  const [x0, z0, x1, z1] = BOX[kind];
  const density = kind === 'stroke' ? DENSITY / 2 : DENSITY;
  const nx = Math.ceil((x1 - x0) * density) + 1;
  const nz = Math.ceil((z1 - z0) * density) + 1;
  const distance = new Float32Array(nx * nz);
  const tone = new Float32Array(nx * nz);
  const { add, cut, warp } = RECIPE[kind](rng);
  const wander = cloud(rng);
  const ridge = wave(rng);
  const bristle = wave(rng);
  const bend = kind === 'stroke' ? 17 : Number.POSITIVE_INFINITY;
  for (let j = 0; j < nz; j++) {
    const z = z0 + j / density;
    for (let i = 0; i < nx; i++) {
      const x = x0 + i / density;
      const wx = x + warp * (wander(x * 2.2, z * 2.2) + 0.45 * wander(x * 6 + 7, z * 6));
      const wz = z + warp * (wander(x * 2.2 + 13, z * 2.2 + 5) + 0.45 * wander(x * 6, z * 6 + 17));
      let d = -9;
      for (const field of add) d = Math.max(d, field(wx, wz));
      for (const field of cut) d = Math.min(d, -field(wx, wz));
      // Close the shape before its box ends, so no outline is ever cut straight.
      d = Math.min(d, x - x0 - 0.06, x1 - x - 0.06, z - z0 - 0.06, z1 - z - 0.06);
      const across = z + (x * x) / bend;
      const drag =
        kind === 'foam'
          ? 0
          : 0.2 * ridge(across * 3.3 + 0.25 * x + 30) + 0.17 * bristle(across * 9 + x * 0.5);
      distance[j * nx + i] = d;
      tone[j * nx + i] = 0.86 + drag + 0.16 * wander(x * 1.3 + 3, z * 1.3);
    }
  }
  return { x0, z0, nx, nz, density, distance, tone };
}

const baked = new Map<PaintShapeKind, PaintShape[]>();

/** All variants of a kind. The first call bakes them (a few milliseconds, behind the loading screen). */
export function paintShapes(kind: PaintShapeKind): readonly PaintShape[] {
  let list = baked.get(kind);
  if (!list) {
    list = Array.from({ length: VARIANTS[kind] }, (_, i) =>
      bake(kind, 7919 * (i + 1) + kind.length * 104729),
    );
    baked.set(kind, list);
  }
  return list;
}
