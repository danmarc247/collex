import type { SectorTheme } from '../../../shared/worldVocab';
import type { Rng } from '../../core';

import type { Rect } from '../builder';
import { ANCHORS, type AnchorTemplate, templateSize } from '../templates';
import type { RoomStyle, SectorParams } from '../tuning';

/** Thrown when one attempt cannot produce a sector; the caller retries with a derived seed. */
export class LevelGenError extends Error {}

export interface GenRoom extends Rect {
  id: number;
  style: RoomStyle;
  template: AnchorTemplate | null;
}

export interface Segment extends Rect {
  horizontal: boolean;
}

// ---------------------------------------------------------------- layout

/** Start with a sweep. Connect its tail to a neighbouring plot and reverse
 * the intervening section. Each bend keeps a single visit to every plot. */
export function sweep(size: number, rng: Rng, branches?: Rng) {
  const n = Math.max(4, Math.round((size - 2) / 21));
  const plots: Rect[] = [];
  const edge = (i: number) => 1 + Math.floor((i * (size - 2)) / n);
  for (let y = 0; y < n; y++)
    for (let i = 0; i < n; i++) {
      const x = y % 2 ? n - 1 - i : i;
      plots.push({ x: edge(x), y: edge(y), w: edge(x + 1) - edge(x), h: edge(y + 1) - edge(y) });
    }
  const beside = (a: Rect, b: Rect) =>
    (a.x === b.x && (a.y + a.h === b.y || b.y + b.h === a.y)) ||
    (a.y === b.y && (a.x + a.w === b.x || b.x + b.w === a.x));
  for (let step = 0; step < plots.length; step++) {
    if (rng.chance(0.5)) plots.reverse();
    const end = plots.at(-1) as Rect;
    const choices = plots.slice(0, -2).filter((r) => beside(r, end));
    if (choices.length) {
      const cut = plots.indexOf(rng.pick(choices)) + 1;
      plots.push(...plots.splice(cut).reverse());
    }
  }
  const links: [number, number][] = [];
  for (let i = 1; i < plots.length; i++) links.push([i - 1, i]);
  // A short loop around a pair of rooms gives each alley a second way out.
  const corners = plots
    .map((_, i) => i)
    .filter((i) => i >= 2 && i + 3 < plots.length - 2 && beside(plots[i] as Rect, plots[i + 3] as Rect));
  if (corners.length) {
    const a = rng.pick(corners);
    links.push([a, a + 3]);
    // Fold one U into two short side rooms, keeping the entry and boss approach intact.
    if (branches?.chance(0.35)) {
      links.splice(a + 1, 1);
      const loops = corners.filter((i) => Math.abs(i - a) > 3);
      if (loops.length && branches.chance(0.42)) {
        const b = branches.pick(loops);
        links.push([b, b + 3]);
      }
    }
  }
  return { plots, links, roles: { start: 0, elite: plots.length - 2, exit: plots.length - 1 } };
}

export function placeRooms(leaves: Rect[], theme: SectorTheme, p: SectorParams, rng: Rng): GenRoom[] {
  const templates = ANCHORS[theme];
  const wanted = theme === 'stacks' ? rng.int(2, 3) : rng.int(2, 4);
  const anchorAt = new Map<Rect, AnchorTemplate>();
  const order = rng.shuffle(leaves.slice(2, -2));
  const pool = rng.shuffle([...templates]);
  for (const t of pool) {
    if (anchorAt.size >= wanted) break;
    const { w, h } = templateSize(t);
    const leaf = order.find((l) => !anchorAt.has(l) && l.w >= w + 2 && l.h >= h + 2);
    if (leaf) anchorAt.set(leaf, t);
  }
  if (anchorAt.size === 0) throw new LevelGenError('no leaf fits an anchor template');
  const rooms: GenRoom[] = [];
  for (const leaf of leaves) {
    const t = anchorAt.get(leaf) ?? null;
    let w: number;
    let h: number;
    let style: RoomStyle;
    if (t) {
      ({ w, h } = templateSize(t));
      const match = p.styles.find((s) => s.zone === t.zone) ?? (p.styles[0] as RoomStyle);
      style = { ...match, zone: t.zone, surface: t.surface, patchAmount: 0 };
    } else {
      const maxW = leaf.w - 2;
      const maxH = leaf.h - 2;
      w = rng.int(Math.max(p.minRoom, maxW - 4), maxW);
      h = rng.int(Math.max(p.minRoom, maxH - 4), maxH);
      style = rng.weighted(p.styles, (s) => s.weight);
    }
    const x = rng.int(leaf.x + 1, leaf.x + leaf.w - 1 - w);
    const y = rng.int(leaf.y + 1, leaf.y + leaf.h - 1 - h);

    rooms.push({ id: rooms.length, x, y, w, h, style, template: t });
  }
  return rooms;
}

export function neighbours(links: readonly [number, number][], n: number): number[][] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, c] of links) {
    adj[a]?.push(c);
    adj[c]?.push(a);
  }
  return adj;
}

export function hops(adj: number[][], from: number): { dist: number[]; parent: number[] } {
  const dist = adj.map(() => -1);
  const parent = adj.map(() => -1);
  dist[from] = 0;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] as number;
    for (const nb of adj[c] ?? []) {
      if (dist[nb] !== -1) continue;
      dist[nb] = (dist[c] as number) + 1;
      parent[nb] = c;
      queue.push(nb);
    }
  }
  return { dist, parent };
}

export interface Roles {
  start: number;
  exit: number;
  elite: number;
}
