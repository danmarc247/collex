/**
 * Polished next to matt: every machine and weapon shows both. Most files already do. Where one lacks an
 * end, its smoothest parts are polished, or its roughest ones dulled, and nothing between them changes.
 * Where nearly everything is polished, part of it turns satin.
 */
import * as THREE from 'three/webgpu';
import { cornersOf, piecesOf } from './pieces';

export const FINISH = {
  /** Roughness up to which a surface counts as polished, and the one a polished part gets. */
  polished: 0.3,
  polish: 0.24,
  /** Roughness from which a surface counts as matt, and the one a dulled part gets. */
  matt: 0.6,
  dull: 0.7,
  /** Each end covers at least this share of the surface, or nobody would see it. */
  least: 0.02,
  /** No shape is polished on more than this: what goes beyond turns satin. */
  most: 0.45,
  satin: 0.4,
  /** Share that is given to loose parts where one finish covers nearly everything. */
  some: 0.2,
} as const;

interface Options {
  /** Vertex attribute with the roughness as its first number. */
  readonly name: string;
  /** Lamps have no finish. */
  readonly skip?: (corner: number) => boolean;
}

/** Roughness is stored in 32 bits, where 0.3 is a hair above 0.3. */
const POLISHED = Math.fround(FINISH.polished);
const MATT = Math.fround(FINISH.matt);

/** Calls `see` with the first corner and the surface of every triangle that is no lamp. */
function eachFace(
  geometry: THREE.BufferGeometry,
  { skip }: Options,
  see: (corner: number, area: number) => void,
): void {
  const at = geometry.getAttribute('position');
  const { index } = geometry;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const total = cornersOf(geometry);
  for (let t = 0; t + 2 < total; t += 3) {
    const [i, j, k] = [0, 1, 2].map((o) => index?.getX(t + o) ?? t + o) as [number, number, number];
    if (skip?.(i)) continue;
    a.fromBufferAttribute(at, i);
    b.fromBufferAttribute(at, j).sub(a);
    c.fromBufferAttribute(at, k).sub(a);
    see(i, b.cross(c).length() / 2);
  }
}

/** Surface per roughness, in the unit of the geometry, squared. */
function areas(geometry: THREE.BufferGeometry, options: Options): Map<number, number> {
  const finish = geometry.getAttribute(options.name);
  const found = new Map<number, number>();
  eachFace(geometry, options, (i, area) => {
    found.set(finish.getX(i), (found.get(finish.getX(i)) ?? 0) + area);
  });
  return found;
}

/** Share of the surface that is polished, and that is matt, 0 to 1. */
export function finishesOf(
  geometry: THREE.BufferGeometry,
  options: Options,
): { polished: number; matt: number } {
  let [all, polished, matt] = [0, 0, 0];
  for (const [rough, area] of areas(geometry, options)) {
    all += area;
    if (rough <= POLISHED) polished += area;
    if (rough >= MATT) matt += area;
  }
  return { polished: all ? polished / all : 0, matt: all ? matt / all : 0 };
}

/** Changes the roughness in place where `geometry` lacks a polished or a matt part. Returns it. */
export function twoFinishes<T extends THREE.BufferGeometry>(geometry: T, options: Options): T {
  calm(geometry, options);
  const { polished, matt } = finishesOf(geometry, options);
  if (polished < FINISH.least) give(geometry, options, (r) => r, FINISH.polish);
  if (matt < FINISH.least) give(geometry, options, (r) => -r, FINISH.dull);
  geometry.getAttribute(options.name).needsUpdate = true;
  return geometry;
}

/** Where most of a shape is polished, the duller part of that turns satin. */
function calm(geometry: THREE.BufferGeometry, options: Options): void {
  const found = [...areas(geometry, options)].sort(([a], [b]) => b - a);
  const all = found.reduce((sum, [, area]) => sum + area, 0);
  let left = found.reduce((sum, [rough, area]) => sum + (rough <= POLISHED ? area : 0), 0);
  const satin = new Set<number>();
  for (const [rough, area] of found) {
    if (rough > POLISHED || left <= all * FINISH.most) continue;
    satin.add(rough);
    left -= area;
  }
  change(geometry, options, (_, rough) => (satin.has(rough) ? FINISH.satin : rough));
}

/**
 * Gives `value` to the end of the scale that `order` puts first. If that finish covers most of the shape,
 * only to some of its loose parts, the larger ones first: rings and brackets on a body that stays.
 */
function give(
  geometry: THREE.BufferGeometry,
  options: Options,
  order: (rough: number) => number,
  value: number,
): void {
  const found = [...areas(geometry, options)].sort(([a], [b]) => order(a) - order(b));
  const all = found.reduce((sum, [, area]) => sum + area, 0);
  let sum = 0;
  for (const [level, area] of found) {
    if (sum >= all * FINISH.least) return;
    if (sum + area <= all * FINISH.most) {
      sum += area;
      change(geometry, options, (_, rough) => (rough === level ? value : rough));
      continue;
    }
    const { of } = piecesOf(geometry);
    const finish = geometry.getAttribute(options.name);
    const parts = new Map<number, number>();
    eachFace(geometry, options, (i, size) => {
      if (finish.getX(i) === level) parts.set(of(i), (parts.get(of(i)) ?? 0) + size);
    });
    const chosen = new Set<number>();
    for (const [part, size] of [...parts].sort(([, a], [, b]) => b - a)) {
      if (sum + size > all * FINISH.some) continue;
      sum += size;
      chosen.add(part);
    }
    change(geometry, options, (i, rough) => (rough === level && chosen.has(of(i)) ? value : rough));
  }
}

function change(
  geometry: THREE.BufferGeometry,
  { name, skip }: Options,
  to: (corner: number, rough: number) => number,
): void {
  const finish = geometry.getAttribute(name);
  const now = Float32Array.from({ length: finish.count }, (_, i) => finish.getX(i));
  now.forEach((rough, i) => {
    if (!skip?.(i)) finish.setX(i, to(i, rough));
  });
}
