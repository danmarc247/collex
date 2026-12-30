/** Shapes that a hull turns into when it is torn open: bent sheets, open cans, rings and what was inside. */
import { emptySoup, type Soup, type Vec } from './soup';

export interface Finish {
  readonly colour: Vec;
  readonly rough: number;
  readonly metal: number;
}
/** Paint of the object, metal of its torn edges and the dark of its inside. */
export interface Finishes {
  readonly paint: Finish;
  readonly bare: Finish;
  readonly inside: Finish;
}
export type Draw = () => number;

const THICK = 0.024;
/** Sides of cans and rings. */
const SIDES = 10;

const shaded = ({ colour }: Finish, by: number): Vec => [
  Math.min(1, colour[0] * by),
  Math.min(1, colour[1] * by),
  Math.min(1, colour[2] * by),
];

function face(out: Soup, corners: readonly Vec[], finish: Finish, shades: readonly number[]): void {
  for (let k = 1; k + 1 < corners.length; k++) {
    for (const c of [0, k, k + 1]) {
      out.at.push(...(corners[c] as Vec));
      out.colour.push(...shaded(finish, shades[c] ?? 1));
    }
    out.rough.push(finish.rough);
    out.metal.push(finish.metal);
    out.lit.push(0);
  }
}

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** `map` takes 0..1 twice to a place on the painted face, which looks along du x dv. */
export function sheet(
  map: (u: number, v: number) => Vec,
  [nu, nv]: readonly [number, number],
  torn: number,
  look: Finishes,
  draw: Draw,
): Soup {
  const out = emptySoup();
  const front: Vec[] = [];
  const back: Vec[] = [];
  const shade: number[] = [];
  const at = (i: number, j: number) => j * (nu + 1) + i;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const bite = () => (0.2 + 0.8 * draw()) * torn;
      let [u, v] = [i / nu, j / nv];
      u += i === 0 ? bite() : i === nu ? -bite() : (draw() - 0.5) * torn;
      v += j === 0 ? bite() : j === nv ? -bite() : (draw() - 0.5) * torn;
      const p = map(u, v);
      const e = 0.01;
      const n = unit(cross(minus(map(u + e, v), p), minus(map(u, v + e), p)));
      front.push(p);
      back.push([p[0] - n[0] * THICK, p[1] - n[1] * THICK, p[2] - n[2] * THICK]);
      shade.push(0.72 + 0.34 * draw());
    }
  const quad = (side: readonly Vec[], ids: readonly number[], finish: Finish, by: number) =>
    face(
      out,
      ids.map((id) => side[id] as Vec),
      finish,
      ids.map((id) => (shade[id] as number) * by),
    );
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const ids = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      quad(front, ids, look.paint, 1);
      quad(back, [...ids].reverse(), look.inside, 1);
    }
  const rim = (a: number, b: number) =>
    face(
      out,
      [front[b] as Vec, front[a] as Vec, back[a] as Vec, back[b] as Vec],
      look.bare,
      [1, 0.85, 0.7, 0.8],
    );
  for (let i = 0; i < nu; i++) {
    rim(at(i, 0), at(i + 1, 0));
    rim(at(i + 1, nv), at(i, nv));
  }
  for (let j = 0; j < nv; j++) {
    rim(at(nu, j), at(nu, j + 1));
    rim(at(0, j + 1), at(0, j));
  }
  return out;
}

const spot = (r: number, turn: number, y: number): Vec => [Math.sin(turn) * r, y, Math.cos(turn) * r];
const turnOf = (i: number): number => ((i % SIDES) / SIDES) * Math.PI * 2;

/** A drum about the y axis from 0 to `high`. `torn` 0 closes it with a lid, more opens it with a ragged edge. */
export function can(r: number, high: number, torn: number, look: Finishes, draw: Draw): Soup {
  const out = emptySoup();
  const tops = Array.from({ length: SIDES }, () => high * (1 - torn * draw()));
  const shades = Array.from({ length: SIDES }, () => 0.75 + 0.3 * draw());
  const ring = (radius: number, y: (i: number) => number) =>
    Array.from({ length: SIDES }, (_, i) => spot(radius, turnOf(i), y(i)));
  const [foot, top] = [ring(r, () => 0), ring(r, (i) => tops[i] as number)];
  const inner = Math.max(r * 0.5, r - THICK);
  const [innerFoot, innerTop] = [ring(inner, () => THICK), ring(inner, (i) => tops[i] as number)];
  for (let i = 0; i < SIDES; i++) {
    const n = (i + 1) % SIDES;
    const [s, t] = [shades[i] as number, shades[n] as number];
    const pick = (side: Vec[], k: number) => side[k] as Vec;
    face(out, [pick(foot, i), pick(foot, n), pick(top, n), pick(top, i)], look.paint, [
      s * 0.7,
      t * 0.7,
      t,
      s,
    ]);
    if (torn <= 0) continue;
    face(
      out,
      [pick(innerFoot, n), pick(innerFoot, i), pick(innerTop, i), pick(innerTop, n)],
      look.inside,
      [0.6, 0.6, 1, 1],
    );
    face(
      out,
      [pick(top, i), pick(top, n), pick(innerTop, n), pick(innerTop, i)],
      look.bare,
      [1, 0.9, 0.8, 0.8],
    );
  }
  face(
    out,
    [...foot].reverse(),
    look.paint,
    foot.map(() => 0.6),
  );
  if (torn > 0)
    face(
      out,
      innerFoot,
      look.inside,
      foot.map(() => 0.5),
    );
  else face(out, top, look.paint, shades);
  return out;
}

/** A band of metal, knocked out of round by `bent`. */
export function ring(r: number, high: number, bent: number, look: Finishes, draw: Draw): Soup {
  const out = emptySoup();
  const wide = Math.min(0.05, r * 0.2);
  const phase = draw() * Math.PI;
  const reach = (i: number) => 1 + bent * Math.cos(2 * (turnOf(i) + phase));
  const at = (i: number, less: number, y: number) => spot((r - less) * reach(i), turnOf(i), y);
  for (let i = 0; i < SIDES; i++) {
    const s = 0.75 + 0.3 * draw();
    const shades = [s, s, s, s];
    const [a, b] = [i, i + 1];
    face(out, [at(a, 0, 0), at(b, 0, 0), at(b, 0, high), at(a, 0, high)], look.paint, shades);
    face(out, [at(b, wide, 0), at(a, wide, 0), at(a, wide, high), at(b, wide, high)], look.inside, shades);
    face(out, [at(a, 0, high), at(b, 0, high), at(b, wide, high), at(a, wide, high)], look.bare, shades);
    face(out, [at(b, 0, 0), at(a, 0, 0), at(a, wide, 0), at(b, wide, 0)], look.inside, shades);
  }
  return out;
}

export function block(min: Vec, max: Vec, finish: Finish, draw: Draw): Soup {
  const out = emptySoup();
  const p = (x: number, y: number, z: number): Vec => [
    x ? max[0] : min[0],
    y ? max[1] : min[1],
    z ? max[2] : min[2],
  ];
  const s = 0.75 + 0.35 * draw();
  for (const corners of [
    [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)],
    [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)],
    [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)],
    [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)],
    [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)],
    [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)],
  ])
    face(out, corners, finish, [s * 0.75, s * 0.75, s, s]);
  return out;
}

/** A torn hose of four sides through the given places. */
export function hose(places: readonly Vec[], r: number, look: Finishes): Soup {
  const out = emptySoup();
  const rings = places.map((p, i) => {
    const before = places[Math.max(0, i - 1)] as Vec;
    const after = places[Math.min(places.length - 1, i + 1)] as Vec;
    const along = unit(minus(after, before));
    const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const up = cross(side, along);
    return [0, 1, 2, 3].map((k): Vec => {
      const [c, s] = [Math.cos((k * Math.PI) / 2) * r, Math.sin((k * Math.PI) / 2) * r];
      return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s];
    });
  });
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < 4; k++) {
      const [a, b] = [rings[i] as Vec[], rings[i + 1] as Vec[]];
      const n = (k + 1) % 4;
      face(out, [a[k] as Vec, a[n] as Vec, b[n] as Vec, b[k] as Vec], look.inside, [1.3, 0.9, 0.9, 1.3]);
    }
  face(out, [...(rings[0] as Vec[])].reverse(), look.bare, [1, 1, 1, 1]);
  face(out, rings[rings.length - 1] as Vec[], look.bare, [1, 1, 1, 1]);
  return out;
}
