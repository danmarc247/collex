/**
 * Triangles with their finish, in one plain layout for both kinds of furniture models, and the closed parts they
 * form. A model is an assembly: what does not share a corner is a part of its own.
 */
import type * as THREE from 'three/webgpu';

export type Vec = [number, number, number];

/** Nine numbers per triangle for places and colours, one roughness and one metal. */
export interface Soup {
  readonly at: number[];
  readonly colour: number[];
  readonly rough: number[];
  readonly metal: number[];
  /** 1 where the model glows: a lamp or a screen. */
  readonly lit: number[];
}

export const emptySoup = (): Soup => ({ at: [], colour: [], rough: [], metal: [], lit: [] });
export const triangles = (s: Soup): number => s.rough.length;

export interface Box {
  readonly min: Vec;
  readonly max: Vec;
}
export const boxOf = (at: ArrayLike<number>): Box => {
  const min: Vec = [Infinity, Infinity, Infinity];
  const max: Vec = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < at.length; i++) {
    const k = i % 3;
    const v = at[i] as number;
    if (v < (min[k] as number)) min[k] = v;
    if (v > (max[k] as number)) max[k] = v;
  }
  return { min, max };
};
export const sizeOf = ({ min, max }: Box): Vec => [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
export const middleOf = ({ min, max }: Box): Vec => [
  (max[0] + min[0]) / 2,
  (max[1] + min[1]) / 2,
  (max[2] + min[2]) / 2,
];

/** Copies triangle `t` of `from` to the end of `to`. */
export function copyTriangle(from: Soup, t: number, to: Soup): void {
  for (let k = 0; k < 9; k++) {
    to.at.push(from.at[t * 9 + k] as number);
    to.colour.push(from.colour[t * 9 + k] as number);
  }
  to.rough.push(from.rough[t] as number);
  to.metal.push(from.metal[t] as number);
  to.lit.push(from.lit[t] as number);
}

/**
 * Reads a model in the layout of the kit (aSurf) or of a file (aPbr, aEmissive). The turned copies that draw the
 * ink line are left out. `bright` lifts the paint of files, whose own material does the same.
 */
export function readSoup(geometry: THREE.BufferGeometry, bright = 1): Soup {
  const position = geometry.getAttribute('position');
  const colour = geometry.getAttribute('color');
  const surf = geometry.getAttribute('aSurf');
  const pbr = geometry.getAttribute('aPbr');
  const glow = geometry.getAttribute('aEmissive');
  const ink = geometry.getAttribute('ink');
  const index = geometry.getIndex();
  const out = emptySoup();
  if (!colour || (!surf && !pbr)) return out;
  const count = index?.count ?? position.count;
  const lift = surf ? 1 : bright;
  for (let i = 0; i + 2 < count; i += 3) {
    const ids = [0, 1, 2].map((k) => index?.getX(i + k) ?? i + k) as Vec;
    if (ink && ids.every((id) => ink.getX(id) > 0)) continue;
    for (const id of ids) {
      out.at.push(position.getX(id), position.getY(id), position.getZ(id));
      out.colour.push(
        Math.min(1, colour.getX(id) * lift),
        Math.min(1, colour.getY(id) * lift),
        Math.min(1, colour.getZ(id) * lift),
      );
    }
    const first = ids[0];
    out.rough.push(surf ? surf.getY(first) : pbr.getX(first));
    out.metal.push(surf ? surf.getZ(first) : pbr.getY(first));
    const light = surf
      ? surf.getX(first)
      : glow
        ? Math.max(glow.getX(first), glow.getY(first), glow.getZ(first))
        : 0;
    out.lit.push(light > 0.01 ? 1 : 0);
  }
  return out;
}

export interface Part {
  readonly soup: Soup;
  readonly box: Box;
  readonly area: number;
}

const areaOf = (at: readonly number[], t: number): number => {
  const v = (k: number) => at[t * 9 + k] as number;
  const [ax, ay, az] = [v(3) - v(0), v(4) - v(1), v(5) - v(2)];
  const [bx, by, bz] = [v(6) - v(0), v(7) - v(1), v(8) - v(2)];
  return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2;
};
export const soupArea = (s: Soup): number => {
  let sum = 0;
  for (let t = 0; t < triangles(s); t++) sum += areaOf(s.at, t);
  return sum;
};

/** The parts of a model, the largest surface first. Corners closer than half a millimetre are one. */
export function partsOf(soup: Soup): Part[] {
  const corner = new Map<string, number>();
  const parent: number[] = [];
  const root = (i: number): number => {
    let at = i;
    while (parent[at] !== at) {
      parent[at] = parent[parent[at] as number] as number;
      at = parent[at] as number;
    }
    return at;
  };
  const first: number[] = [];
  for (let t = 0; t < triangles(soup); t++) {
    const ids = [0, 1, 2].map((k) => {
      const o = t * 9 + k * 3;
      const key = [0, 1, 2].map((a) => Math.round((soup.at[o + a] as number) * 2000)).join();
      let id = corner.get(key);
      if (id === undefined) {
        id = parent.push(parent.length) - 1;
        corner.set(key, id);
      }
      return id;
    }) as Vec;
    parent[root(ids[0])] = root(ids[1]);
    parent[root(ids[1])] = root(ids[2]);
    first.push(ids[0]);
  }
  const groups = new Map<number, Soup>();
  first.forEach((id, t) => {
    const own = root(id);
    let group = groups.get(own);
    if (!group) {
      group = emptySoup();
      groups.set(own, group);
    }
    copyTriangle(soup, t, group);
  });
  return [...groups.values()]
    .map((s) => ({ soup: s, box: boxOf(s.at), area: soupArea(s) }))
    .sort((a, b) => b.area - a.area);
}

/**
 * The same part with at most about `most` triangles: corners are gathered in a grid that has at least two cells
 * along every axis, so a thin bar stays a bar. Boxes with bevels turn into plain boxes.
 */
export function simpler(part: Part, most: number): Soup {
  if (triangles(part.soup) <= most) return part.soup;
  let best: Soup | null = null;
  for (let fine = 6; fine >= 2 && !best; fine--) {
    const made = gathered(part, fine);
    if (triangles(made) <= most || fine === 2) best = made;
  }
  return best ?? part.soup;
}

function gathered({ soup, box }: Part, fine: number): Soup {
  const size = sizeOf(box);
  const longest = Math.max(...size);
  const cells = size.map((s) => Math.max(2, Math.round((s / longest) * fine)));
  const cellOf = (o: number): number =>
    [0, 1, 2].reduce((id, a) => {
      const n = cells[a] as number;
      const share = ((soup.at[o + a] as number) - (box.min[a] as number)) / (size[a] || 1);
      return id * 8 + Math.min(n - 1, Math.floor(share * n));
    }, 0);
  const sums = new Map<number, { at: Vec; n: number }>();
  const ids: number[] = [];
  for (let o = 0; o < soup.at.length; o += 3) {
    const id = cellOf(o);
    ids.push(id);
    const sum = sums.get(id) ?? { at: [0, 0, 0], n: 0 };
    for (let a = 0; a < 3; a++) sum.at[a] = (sum.at[a] as number) + (soup.at[o + a] as number);
    sum.n++;
    sums.set(id, sum);
  }
  const out = emptySoup();
  const seen = new Set<string>();
  for (let t = 0; t < triangles(soup); t++) {
    const own = [ids[t * 3], ids[t * 3 + 1], ids[t * 3 + 2]] as Vec;
    if (own[0] === own[1] || own[1] === own[2] || own[0] === own[2]) continue;
    // The same three places in the same turn: one triangle is enough.
    const turn = own.indexOf(Math.min(...own));
    const key = [0, 1, 2].map((k) => own[(turn + k) % 3]).join();
    if (seen.has(key)) continue;
    seen.add(key);
    for (let k = 0; k < 3; k++) {
      const sum = sums.get(own[k] as number) as { at: Vec; n: number };
      for (let a = 0; a < 3; a++) {
        out.at.push((sum.at[a] as number) / sum.n);
        out.colour.push(soup.colour[t * 9 + k * 3 + a] as number);
      }
    }
    out.rough.push(soup.rough[t] as number);
    out.metal.push(soup.metal[t] as number);
    out.lit.push(soup.lit[t] as number);
  }
  return out;
}
