/**
 * Takes a furniture model apart along its real seams. The hull is opened: a box into bent panels and what was
 * inside, a drum into a can, two staves and a lid. Doors, tanks, bars and heads are parts of the model already and
 * stay whole; every small part goes with the nearest piece. The same model and seed give the same pieces.
 */
import type { ViewRng } from '../../rng';
import { block, can, type Finish, type Finishes, hose, ring, sheet } from './sheet';
import {
  type Box,
  boxOf,
  copyTriangle,
  emptySoup,
  middleOf,
  type Part,
  partsOf,
  type Soup,
  simpler,
  sizeOf,
  soupArea,
  triangles,
  type Vec,
} from './soup';

export const CUT = {
  /** Most triangles of one piece. */
  triangles: 130,
  /** Of these, how many a whole part may keep, and one that only goes along. */
  own: 72,
  along: 20,
  /** Share of the whole box from which a part is the hull. */
  hull: 0.3,
  /** Metres: panels longer than this come in two. */
  panel: 1.15,
} as const;

export interface CutOptions {
  /** Pieces without chips. */
  readonly most: number;
  readonly chips: number;
  readonly draw: ViewRng;
  readonly bare: Finish;
  readonly inside: Finish;
}

export interface RawPiece {
  readonly soup: Soup;
  /** 1 to 3: a drum about x, y or z of the model. 0: anything else. */
  readonly round: 0 | 1 | 2 | 3;
  readonly glass: boolean;
  readonly chip: boolean;
}

interface Seed {
  soup: Soup;
  box: Box;
  round: 0 | 1 | 2 | 3;
  worth: number;
  /** Moves what goes along with a bent panel. */
  bend?: (p: Vec) => Vec;
  glass: boolean;
}

const volumeOf = (box: Box): number => sizeOf(box).reduce((v, s) => v * Math.max(s, 0.01), 1);
const others = (axis: number): [number, number] => [(axis + 1) % 3, (axis + 2) % 3];

/** The axis a part is round about, or -1. */
export function roundAxis({ soup, box }: Part): number {
  const size = sizeOf(box);
  const mid = middleOf(box);
  for (const axis of [1, 0, 2]) {
    const [a, b] = others(axis);
    const [sa, sb] = [size[a] as number, size[b] as number];
    if (triangles(soup) < 20 || Math.min(sa, sb) < Math.max(sa, sb) * 0.86) continue;
    let far = 0;
    for (let o = 0; o < soup.at.length; o += 3) {
      const x = ((soup.at[o + a] as number) - (mid[a] as number)) / (sa / 2);
      const y = ((soup.at[o + b] as number) - (mid[b] as number)) / (sb / 2);
      far = Math.max(far, x * x + y * y);
    }
    if (far < 1.16) return axis;
  }
  return -1;
}

/** Colour, roughness and metal that cover most of a shape. Lit faces count as dark glass. */
function finishOf(soup: Soup, only: (t: number) => boolean = () => true): Finish | null {
  const colour: Vec = [0, 0, 0];
  let [rough, metal, sum] = [0, 0, 0];
  const one = emptySoup();
  for (let t = 0; t < triangles(soup); t++) {
    if (soup.lit[t] || !only(t)) continue;
    one.at.length = one.colour.length = one.rough.length = one.metal.length = one.lit.length = 0;
    copyTriangle(soup, t, one);
    const area = soupArea(one);
    for (let k = 0; k < 9; k++)
      colour[k % 3] = (colour[k % 3] as number) + ((one.colour[k] as number) * area) / 3;
    rough += (one.rough[0] as number) * area;
    metal += (one.metal[0] as number) * area;
    sum += area;
  }
  if (sum <= 0) return null;
  return {
    colour: colour.map((c) => c / sum) as Vec,
    rough: rough / sum,
    metal: metal / sum,
  };
}

const gap = (a: Box, b: Box): number =>
  Math.hypot(
    ...[0, 1, 2].map((k) =>
      Math.max(0, (a.min[k] as number) - (b.max[k] as number), (b.min[k] as number) - (a.max[k] as number)),
    ),
  );

const seedOf = (soup: Soup, round: Seed['round'] = 0, glass = false): Seed => ({
  soup,
  box: boxOf(soup.at),
  round,
  worth: soupArea(soup),
  glass,
});

function panels(hull: Part, look: Finishes, draw: ViewRng): Seed[] {
  const { min, max } = hull.box;
  const size = sizeOf(hull.box);
  const out: Seed[] = [];
  for (const [axis, sign] of [
    [2, 1],
    [0, 1],
    [0, -1],
    [1, 1],
    [2, -1],
  ] as const) {
    // du x dv has to look along the axis.
    const [a, b] = sign > 0 ? others(axis) : (others(axis).reverse() as [number, number]);
    const [wide, high] = [size[a] as number, size[b] as number];
    const paint =
      finishOf(hull.soup, (t) => {
        const v = (k: number) => hull.soup.at[t * 9 + k] as number;
        const [p, q] = [
          [v(3) - v(0), v(4) - v(1), v(5) - v(2)],
          [v(6) - v(0), v(7) - v(1), v(8) - v(2)],
        ] as [Vec, Vec];
        const [ka, kb] = others(axis);
        const along = (p[ka] as number) * (q[kb] as number) - (p[kb] as number) * (q[ka] as number);
        return along * sign > 0;
      }) ?? look.paint;
    const cuts = Math.max(wide, high) > CUT.panel ? 2 : 1;
    for (let c = 0; c < cuts; c++) {
      const longU = wide >= high;
      const [from, share] = [c / cuts, 1 / cuts];
      const arch = (draw() - 0.35) * 0.2 * Math.min(wide, high);
      const fold = (0.08 + 0.14 * draw()) * Math.min(wide, high);
      const [su, sv] = [draw() < 0.5 ? 1 : 0, draw() < 0.5 ? 1 : 0];
      const lift = (u: number, v: number): number => {
        const corner = Math.max(0, (su ? u : 1 - u) + (sv ? v : 1 - v) - 1.25) / 0.75;
        return arch * (1 - (2 * u - 1) ** 2) - fold * corner * corner;
      };
      const map = (u: number, v: number): Vec => {
        const p: Vec = [0, 0, 0];
        p[a] = (min[a] as number) + wide * (longU ? from + u * share : u);
        p[b] = (min[b] as number) + high * (longU ? v : from + v * share);
        p[axis] = ((sign > 0 ? max : min)[axis] as number) + sign * lift(u, v);
        return p;
      };
      const seed = seedOf(sheet(map, [3, 3], 0.05, { ...look, paint }, draw));
      seed.bend = (p) => {
        const u = ((p[a] as number) - (min[a] as number)) / wide;
        const v = ((p[b] as number) - (min[b] as number)) / high;
        const clamp = (x: number) => Math.min(1, Math.max(0, x));
        const [mu, mv] = longU ? [(u - from) / share, v] : [u, (v - from) / share];
        const moved: Vec = [...p];
        moved[axis] = (p[axis] as number) + sign * lift(clamp(mu), clamp(mv));
        return moved;
      };
      out.push(seed);
    }
  }
  return out;
}

/** What a closed box had inside: a unit, two smaller ones and a torn hose, on the floor plate. */
function innards(box: Box, look: Finishes, draw: ViewRng): Seed {
  const size = sizeOf(box);
  const mid = middleOf(box);
  const out = emptySoup();
  const add = (soup: Soup) => {
    for (let t = 0; t < triangles(soup); t++) copyTriangle(soup, t, out);
  };
  const [x, z] = [size[0] * 0.3, size[2] * 0.3];
  const tall = Math.min(size[1] * 0.36, 0.5);
  const y = box.min[1] + 0.02;
  add(block([mid[0] - x, y, mid[2] - z], [mid[0] + x, y + 0.03, mid[2] + z], look.bare, draw));
  const cut = (draw() - 0.5) * x;
  add(
    block(
      [mid[0] - x * 0.85, y + 0.03, mid[2] - z * 0.8],
      [mid[0] + cut, y + tall, mid[2] + z * 0.8],
      look.inside,
      draw,
    ),
  );
  add(
    block(
      [mid[0] + cut + 0.02, y + 0.03, mid[2] - z * 0.7],
      [mid[0] + x * 0.85, y + tall * 0.6, mid[2] + z * 0.4],
      look.bare,
      draw,
    ),
  );
  const start: Vec = [mid[0] + cut * 0.5, y + tall * 0.9, mid[2] + z * 0.5];
  add(
    hose(
      [
        start,
        [start[0] + x * 0.5, start[1] + 0.08, start[2] + z * 0.5],
        [start[0] + x * 1.1, start[1] - 0.02, start[2] + z * 0.7],
        [start[0] + x * 1.4, start[1] - tall * 0.5, start[2] + z * 0.4],
      ],
      0.022,
      look,
    ),
  );
  return { ...seedOf(out), worth: 1e6 };
}

/** Moves a shape built about the y axis so that it stands where a round part was. */
function placed(soup: Soup, axis: number, from: Vec): Soup {
  for (let o = 0; o < soup.at.length; o += 3) {
    const p = [soup.at[o], soup.at[o + 1], soup.at[o + 2]] as Vec;
    const [a, b] = others(axis);
    const q: Vec = [0, 0, 0];
    q[axis] = p[1];
    // z, x, y keep their turn, so faces stay outside.
    q[a] = p[2];
    q[b] = p[0];
    for (let k = 0; k < 3; k++) soup.at[o + k] = (q[k] as number) + (from[k] as number);
  }
  return soup;
}

function drum(part: Part, axis: number, look: Finishes, draw: ViewRng): Seed {
  const size = sizeOf(part.box);
  const from = middleOf(part.box);
  from[axis] = part.box.min[axis] as number;
  const paint = finishOf(part.soup) ?? look.paint;
  const r = (size[others(axis)[0]] as number) / 2;
  const soup = can(r, size[axis] as number, 0, { ...look, paint }, draw);
  return seedOf(placed(soup, axis, from), (axis + 1) as Seed['round']);
}

/** A drum that holds the whole object: the lower half stays a can, the rest is torn off it. */
function openDrum(hull: Part, look: Finishes, draw: ViewRng): Seed[] {
  const { min } = hull.box;
  const size = sizeOf(hull.box);
  const mid = middleOf(hull.box);
  const r = Math.min(size[0], size[2]) / 2;
  const foot: Vec = [mid[0], min[1], mid[2]];
  const low = size[1] * 0.56;
  const out = [seedOf(placed(can(r, low, 0.22, look, draw), 1, foot), 2)];
  for (const side of [0, 1]) {
    const turn = side * Math.PI + (draw() - 0.5) * 0.6;
    const wide = 2.1 + draw() * 0.6;
    const open = 1.25 + draw() * 0.5;
    const map = (u: number, v: number): Vec => {
      const a = ((u - 0.5) * wide) / open;
      const flat = r * open;
      const [x, z] = [Math.sin(a) * flat, Math.cos(a) * flat - flat + r];
      return [
        foot[0] + x * Math.cos(turn) + z * Math.sin(turn),
        foot[1] + low * 0.92 + v * (size[1] - low),
        foot[2] - x * Math.sin(turn) + z * Math.cos(turn),
      ];
    };
    out.push(seedOf(sheet(map, [4, 2], 0.07, look, draw)));
  }
  const lid = (u: number, v: number): Vec => {
    const [x, z] = [2 * u - 1, 1 - 2 * v];
    const square = Math.max(Math.abs(x), Math.abs(z)) || 1;
    const round = square / (Math.hypot(x, z) || 1);
    const [cx, cz] = [x * round, z * round];
    return [
      foot[0] + cx * r * 0.94,
      foot[1] + size[1] + 0.05 * (cx * cx - 0.5 * cz),
      foot[2] + cz * r * 0.94,
    ];
  };
  out.push(seedOf(sheet(lid, [3, 3], 0.02, look, draw)));
  const band = placed(ring(r * 1.03, 0.05, 0.12, { ...look, paint: look.bare }, draw), 1, [
    foot[0],
    foot[1] + size[1] * 0.7,
    foot[2],
  ]);
  out.push(seedOf(band));
  return out.map((s, i) => ({ ...s, worth: 1e5 - i }));
}

function chip(size: number, look: Finishes, draw: ViewRng): Soup {
  const [w, h, bend] = [size * (0.7 + draw()), size * (0.5 + 0.7 * draw()), draw() * 0.4];
  const map = (u: number, v: number): Vec => [
    (u - 0.5) * w,
    bend * size * (u - 0.5) * (v - 0.5) * 4,
    (0.5 - v) * h * (0.4 + 0.6 * u),
  ];
  return sheet(map, [1, 1], 0.12, look, draw);
}

function join(to: Soup, from: Soup, bend?: (p: Vec) => Vec): void {
  const start = to.at.length;
  for (let t = 0; t < triangles(from); t++) copyTriangle(from, t, to);
  if (!bend) return;
  for (let o = start; o < to.at.length; o += 3) {
    const p = bend([to.at[o], to.at[o + 1], to.at[o + 2]] as Vec);
    for (let k = 0; k < 3; k++) to.at[o + k] = p[k] as number;
  }
}

/** Turns lamps and screens off: dark, smooth glass. */
function putOut(soup: Soup, inside: Finish): Soup {
  for (let t = 0; t < triangles(soup); t++) {
    if (!soup.lit[t]) continue;
    for (let k = 0; k < 9; k++) soup.colour[t * 9 + k] = (inside.colour[k % 3] as number) * 1.4;
    soup.rough[t] = 0.16;
    soup.metal[t] = 0.2;
    soup.lit[t] = 0;
  }
  return soup;
}

/** The inner skin of an open box is a body of its own once it flies: its faces have to look out. */
function outward({ at, colour }: Soup): void {
  const box = boxOf(at);
  const mid = middleOf(box);
  let volume = 0;
  for (let o = 0; o < at.length; o += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = at
      .slice(o, o + 9)
      .map((v, k) => v - (mid[k % 3] as number)) as [...Vec, ...Vec, ...Vec];
    volume += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (volume >= 0) return;
  for (const list of [at, colour])
    for (let o = 0; o < list.length; o += 9)
      for (let k = 3; k < 6; k++)
        [list[o + k], list[o + k + 3]] = [list[o + k + 3] as number, list[o + k] as number];
}

const litShare = (s: Soup): number => s.lit.reduce((sum, l) => sum + l, 0) / Math.max(1, triangles(s));

export function cutApart(soup: Soup, { most, chips, draw, bare, inside }: CutOptions): RawPiece[] {
  const parts = partsOf(soup);
  const whole = boxOf(soup.at);
  const paint = finishOf(soup) ?? bare;
  const byVolume = [...parts].sort((a, b) => volumeOf(b.box) - volumeOf(a.box));
  const largest = byVolume[0];
  const hull =
    largest && volumeOf(largest.box) >= volumeOf(whole) * CUT.hull && Math.min(...sizeOf(largest.box)) > 0.2
      ? largest
      : null;
  const look: Finishes = { paint: (hull && finishOf(hull.soup)) ?? paint, bare, inside };
  const seeds: Seed[] = [];
  // Light strips are painted on: without the surface behind them they would hang in the air.
  const rest = new Set(parts.filter((p) => Math.min(...sizeOf(p.box)) > 0.004 || p.area < 0.01));
  if (hull) {
    rest.delete(hull);
    const axis = roundAxis(hull);
    if (axis === 1) seeds.push(...openDrum(hull, look, draw));
    else if (axis >= 0) seeds.push(drum(hull, axis, look, draw));
    else seeds.push(innards(hull.box, look, draw), ...panels(hull, look, draw));
    // A second skin round the same hull would hang in the air.
    for (const p of [...rest]) if (volumeOf(p.box) > volumeOf(hull.box) * 0.55) rest.delete(p);
  }
  const total = soupArea(soup);
  for (const part of [...rest]) {
    const size = sizeOf(part.box);
    const [thin, middle, long] = [...size].sort((a, b) => a - b) as Vec;
    const door = part.area > total * 0.045 && middle > 0.15;
    const bar = long > 0.55 && middle < long * 0.3;
    const axis = middle > 0.16 && (thin > 0.02 || middle > 0.5) ? roundAxis(part) : -1;
    if (!door && !bar && axis < 0) continue;
    const glass = litShare(part.soup) > 0.3;
    const seed =
      axis >= 0 && triangles(part.soup) > 40
        ? drum(part, axis, look, draw)
        : seedOf(simpler(part, CUT.own), 0, glass);
    seed.worth = part.area * (door ? 1.6 : axis >= 0 ? 2 : 1);
    seeds.push(seed);
    rest.delete(part);
  }
  // Too few large parts: the next largest ones fall out on their own.
  for (const part of parts) {
    if (seeds.length >= Math.min(5, most)) break;
    if (!rest.delete(part)) continue;
    seeds.push({ ...seedOf(simpler(part, CUT.own), 0, litShare(part.soup) > 0.3), worth: part.area });
  }
  for (const seed of seeds) outward(seed.soup);
  const body = largest && Math.min(...sizeOf(largest.box)) > 0.05 ? largest : null;
  if (!hull && body && seeds.length < 5) seeds.push({ ...innards(body.box, look, draw), worth: 1 });
  seeds.sort((a, b) => b.worth - a.worth);
  const kept = seeds.slice(0, most);
  const loose = [
    ...seeds
      .slice(most)
      .filter((s) => !s.bend)
      .map((s) => ({ soup: s.soup, box: s.box, area: s.worth })),
    ...rest,
  ].sort((a, b) => b.area - a.area);
  for (const part of loose) {
    let near = kept[0];
    let least = Infinity;
    for (const seed of kept) {
      const d = gap(part.box, seed.box) + volumeOf(seed.box) * 1e-3;
      if (d < least) [near, least] = [seed, d];
    }
    const small = simpler(part, CUT.along);
    if (!near || least > 0.12 || triangles(near.soup) + triangles(small) > CUT.triangles) continue;
    join(near.soup, small, near.bend);
  }
  const out: RawPiece[] = kept.map((s) => ({
    soup: putOut(s.soup, inside),
    round: s.round,
    glass: s.glass,
    chip: false,
  }));
  for (let i = 0; i < chips; i++)
    out.push({
      soup: chip(0.07 + 0.06 * draw(), { ...look, paint: i % 2 ? bare : look.paint }, draw),
      round: 0,
      glass: false,
      chip: true,
    });
  return out;
}
