/** Which corners of a shape lie at the same place, and which triangles hang together as one loose piece. */
import type * as THREE from 'three/webgpu';

export interface PieceOptions {
  /** Metres per unit of the geometry. */
  readonly metres?: number;
  /** Corners with different numbers never belong together, even at the same place. */
  readonly group?: (corner: number) => number;
  /** It stands there many times: its thin parts go without a line on `mid`. */
  readonly crowd?: boolean;
}

export interface Pieces {
  /** Number of the place of every corner, and how many places there are. */
  readonly place: Uint32Array;
  readonly places: number;
  /** The piece a corner belongs to: some number that all corners of the piece share. */
  readonly of: (corner: number) => number;
}

/** Corners per drawing, three for a triangle. */
export const cornersOf = (g: THREE.BufferGeometry): number =>
  g.index?.count ?? g.getAttribute('position').count;

/** Corners at the same place get the same number. */
function weld(at: ReturnType<THREE.BufferGeometry['getAttribute']>, o: PieceOptions): Uint32Array {
  const step = 1e-4 / (o.metres ?? 1);
  const seen = new Map<string, number>();
  const place = new Uint32Array(at.count);
  for (let i = 0; i < at.count; i++) {
    const key = `${Math.round(at.getX(i) / step)},${Math.round(at.getY(i) / step)},${Math.round(at.getZ(i) / step)},${o.group?.(i) ?? 0}`;
    const known = seen.get(key);
    place[i] = known ?? seen.size;
    if (known === undefined) seen.set(key, seen.size);
  }
  return place;
}

export function piecesOf(geometry: THREE.BufferGeometry, options: PieceOptions = {}): Pieces {
  const { index } = geometry;
  const place = weld(geometry.getAttribute('position'), options);
  const places = place.reduce((most, p) => Math.max(most, p + 1), 0);
  const parent = new Uint32Array(places);
  for (let i = 0; i < places; i++) parent[i] = i;
  const rootOf = (i: number): number => {
    let root = i;
    while (parent[root] !== root) {
      parent[root] = parent[parent[root] as number] as number;
      root = parent[root] as number;
    }
    return root;
  };
  const total = cornersOf(geometry);
  for (let t = 0; t + 2 < total; t += 3) {
    const a = rootOf(place[index?.getX(t) ?? t] as number);
    parent[rootOf(place[index?.getX(t + 1) ?? t + 1] as number)] = a;
    parent[rootOf(place[index?.getX(t + 2) ?? t + 2] as number)] = a;
  }
  return { place, places, of: (corner) => rootOf(place[corner] as number) };
}
