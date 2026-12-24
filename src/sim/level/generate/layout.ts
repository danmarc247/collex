import type { SectorTheme } from '../../../shared/worldVocab';
import type { Rng } from '../../core';
import { SpatialIndex2D } from '../../spatial/flatbushIndex';
import { type Rect, rectCenter } from '../builder';
import { ANCHORS, type AnchorTemplate, templateSize } from '../templates';
import type { RoomStyle, SectorParams } from '../tuning';

/** Thrown when one attempt cannot produce a sector; the caller retries with a derived seed. */
export class LevelGenError extends Error {}

export interface GenRoom extends Rect {
  id: number;
  style: RoomStyle;
  template: AnchorTemplate | null;
}

export interface BspNode extends Rect {
  left: BspNode | null;
  right: BspNode | null;
  room: number;
}

export interface Segment extends Rect {
  horizontal: boolean;
}

// ---------------------------------------------------------------- layout

export function split(node: BspNode, p: SectorParams, rng: Rng): BspNode {
  const canW = node.w >= p.minLeaf * 2;
  const canH = node.h >= p.minLeaf * 2;
  const big = node.w > p.maxLeaf || node.h > p.maxLeaf;
  // some leaves between min and max split anyway, for variety
  if (!(canW || canH) || (!big && !rng.chance(0.25))) return node;
  let vertical: boolean;
  if (canW && canH) vertical = node.w > node.h * 1.2 ? true : node.h > node.w * 1.2 ? false : rng.chance(0.5);
  else vertical = canW;
  const len = vertical ? node.w : node.h;
  const cut = rng.int(p.minLeaf, len - p.minLeaf);
  if (vertical) {
    node.left = split({ x: node.x, y: node.y, w: cut, h: node.h, left: null, right: null, room: -1 }, p, rng);
    node.right = split(
      { x: node.x + cut, y: node.y, w: node.w - cut, h: node.h, left: null, right: null, room: -1 },
      p,
      rng,
    );
  } else {
    node.left = split({ x: node.x, y: node.y, w: node.w, h: cut, left: null, right: null, room: -1 }, p, rng);
    node.right = split(
      { x: node.x, y: node.y + cut, w: node.w, h: node.h - cut, left: null, right: null, room: -1 },
      p,
      rng,
    );
  }
  return node;
}

export function collectLeaves(n: BspNode, out: BspNode[]) {
  if (n.left && n.right) {
    collectLeaves(n.left, out);
    collectLeaves(n.right, out);
  } else out.push(n);
}

export function placeRooms(leaves: BspNode[], theme: SectorTheme, p: SectorParams, rng: Rng): GenRoom[] {
  const templates = ANCHORS[theme];
  const wanted = theme === 'stacks' ? rng.int(2, 3) : rng.int(2, 4);
  const anchorAt = new Map<BspNode, AnchorTemplate>();
  const order = rng.shuffle([...leaves]);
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
      // prefer rooms that fill most of their leaf, with the odd small one
      w = Math.max(
        p.minRoom,
        Math.min(maxW, rng.chance(0.2) ? rng.int(p.minRoom, maxW) : rng.int(Math.ceil(maxW * 0.65), maxW)),
      );
      h = Math.max(
        p.minRoom,
        Math.min(maxH, rng.chance(0.2) ? rng.int(p.minRoom, maxH) : rng.int(Math.ceil(maxH * 0.65), maxH)),
      );
      style = rng.weighted(p.styles, (s) => s.weight);
    }
    const x = rng.int(leaf.x + 1, leaf.x + leaf.w - 1 - w);
    const y = rng.int(leaf.y + 1, leaf.y + leaf.h - 1 - h);
    leaf.room = rooms.length;
    rooms.push({ id: rooms.length, x, y, w, h, style, template: t });
  }
  return rooms;
}

function subtreeRooms(n: BspNode, out: number[]) {
  if (n.left && n.right) {
    subtreeRooms(n.left, out);
    subtreeRooms(n.right, out);
  } else out.push(n.room);
}

const dist2 = (a: Rect, b: Rect) => {
  const ca = rectCenter(a);
  const cb = rectCenter(b);
  return (ca.x - cb.x) ** 2 + (ca.y - cb.y) ** 2;
};

export function connect(n: BspNode, rooms: GenRoom[], links: [number, number][]) {
  if (!n.left || !n.right) return;
  connect(n.left, rooms, links);
  connect(n.right, rooms, links);
  const L: number[] = [];
  const R: number[] = [];
  subtreeRooms(n.left, L);
  subtreeRooms(n.right, R);
  let best: [number, number] = [L[0] as number, R[0] as number];
  let bestD = Number.POSITIVE_INFINITY;
  for (const a of L)
    for (const c of R) {
      const d = dist2(rooms[a] as GenRoom, rooms[c] as GenRoom);
      if (d < bestD) {
        bestD = d;
        best = [a, c];
      }
    }
  links.push(best);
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

/** Start and exit at the ends of a long tree path; the exit is a dead end behind the elite room. */
export function pickRoles(rooms: GenRoom[], tree: [number, number][], theme: SectorTheme): Roles {
  const adj = neighbours(tree, rooms.length);
  const plain = (id: number) => !(rooms[id] as GenRoom).template;
  const minEliteArea = theme === 'foundry' ? 90 : 56;
  const fromZero = hops(adj, 0).dist;
  const starts = rooms
    .filter((r) => plain(r.id))
    .sort((a, c) => (fromZero[c.id] as number) - (fromZero[a.id] as number) || a.id - c.id);
  for (const s of starts.slice(0, 4)) {
    const { dist, parent } = hops(adj, s.id);
    let best: Roles | null = null;
    let bestScore = -1;
    for (const r of rooms) {
      if (r.id === s.id || !plain(r.id) || (adj[r.id]?.length ?? 0) !== 1) continue;
      const e = parent[r.id] as number;
      if (e < 0 || e === s.id || !plain(e)) continue;
      const er = rooms[e] as GenRoom;
      if (er.w * er.h < minEliteArea) continue;
      if (dist2(s, er) < 24 * 24) continue;
      const score = (dist[r.id] as number) * 1000 + r.w * r.h;
      if (score > bestScore) {
        bestScore = score;
        best = { start: s.id, exit: r.id, elite: e };
      }
    }
    if (best && (dist[best.exit] as number) >= 3) return best;
  }
  // Fallback when strict elite area/start subset finds no match: pick the best valid leaf pair across all plain starts.
  for (const s of starts) {
    const { dist, parent } = hops(adj, s.id);
    let best: Roles | null = null;
    let bestScore = -1;
    for (const r of rooms) {
      if (r.id === s.id || !plain(r.id) || (adj[r.id]?.length ?? 0) !== 1) continue;
      const e = parent[r.id] as number;
      if (e < 0 || e === s.id || !plain(e)) continue;
      const er = rooms[e] as GenRoom;
      const score = (dist[r.id] as number) * 1000 + er.w * er.h;
      if (score > bestScore) {
        bestScore = score;
        best = { start: s.id, exit: r.id, elite: e };
      }
    }
    if (best && (dist[best.exit] as number) >= 2) return best;
  }
  throw new LevelGenError('no start/exit pair with an elite room before the exit');
}

export function addLoops(
  rooms: GenRoom[],
  links: [number, number][],
  exit: number,
  p: SectorParams,
  rng: Rng,
) {
  const has = new Set(links.map(([a, c]) => (a < c ? `${a}:${c}` : `${c}:${a}`)));
  const centers = rooms.map((r) => rectCenter(r));
  const index = SpatialIndex2D.fromPoints(centers);
  for (let a = 0; a < rooms.length; a++) {
    if (a === exit) continue;
    const ca = centers[a] as { x: number; y: number };
    const candidates = index.withinRadius(ca.x, ca.y, p.loopReach);
    for (let k = 0; k < candidates.length; k++) {
      const c = candidates[k] as number;
      if (c <= a || c === exit) continue;
      const key = `${a}:${c}`;
      if (has.has(key)) continue;
      if (!rng.chance(p.loopChance)) continue;
      has.add(key);
      links.push([a, c]);
    }
  }
}
