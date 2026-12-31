/**
 * What a shape needs for its contour, worked out once when it is built: at every corner the direction in
 * which the outline moves (one for all faces that meet there, or a hard edge would tear open) and how
 * wide the line may be on this piece.
 */
import * as THREE from 'three/webgpu';
import { INK, thinnest } from './look';
import { cornersOf, type PieceOptions, piecesOf } from './pieces';

/** Name of the vertex attribute: 0 on the surface, the width of the line on its contour. */
export const CONTOUR = 'ink';

export interface Edges {
  /** Unit vectors, three numbers per corner. */
  readonly out: Float32Array;
  /** Width of the line, 0 (none) to 1. */
  readonly width: Float32Array;
}

/** Triangles that hang together. */
interface Piece {
  readonly box: THREE.Box3;
  volume: number;
  area: number;
}

/** For a rod its diameter, whichever way it points. An open sheet has no volume: there its size counts. */
function thickness({ box, volume, area }: Piece): number {
  const size = box.getSize(new THREE.Vector3()).length();
  return Math.max(area > 0 ? (4 * Math.abs(volume)) / area : 0, size * 0.05);
}

/** Share of the line's width on a piece so many metres thick: an aerial must not turn into a horn. */
function lineOn(metres: number, crowd = false): number {
  const { none, full, least } = INK.piece;
  if (metres <= thinnest(crowd)) return 0;
  return least + (1 - least) * THREE.MathUtils.clamp((metres - none) / (full - none), 0, 1);
}

export function edgesOf(geometry: THREE.BufferGeometry, options: PieceOptions = {}): Edges {
  const at = geometry.getAttribute('position');
  const index = geometry.index;
  const metres = options.metres ?? 1;
  const { place, places, of } = piecesOf(geometry, options);
  const sum = new Float32Array(places * 3);

  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  const [ab, ac, face] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const total = cornersOf(geometry);
  const corner = [0, 0, 0];
  for (let t = 0; t + 2 < total; t += 3) {
    for (let k = 0; k < 3; k++) corner[k] = index?.getX(t + k) ?? t + k;
    for (let k = 0; k < 3; k++) (p[k] as THREE.Vector3).fromBufferAttribute(at, corner[k] as number);
    face.crossVectors(ab.subVectors(p[1], p[0]), ac.subVectors(p[2], p[0]));
    if (face.lengthSq() === 0) continue;
    face.normalize();
    for (let k = 0; k < 3; k++) {
      ab.subVectors(p[(k + 1) % 3] as THREE.Vector3, p[k] as THREE.Vector3);
      ac.subVectors(p[(k + 2) % 3] as THREE.Vector3, p[k] as THREE.Vector3);
      // By angle, so that it does not matter how a flat side is cut into triangles.
      const share = ab.angleTo(ac);
      const o = (place[corner[k] as number] as number) * 3;
      sum[o] = (sum[o] as number) + face.x * share;
      sum[o + 1] = (sum[o + 1] as number) + face.y * share;
      sum[o + 2] = (sum[o + 2] as number) + face.z * share;
    }
  }

  const pieces = new Map<number, Piece>();
  for (let i = 0; i < at.count; i++) {
    const own = of(i);
    let piece = pieces.get(own);
    if (!piece) {
      piece = { box: new THREE.Box3(), volume: 0, area: 0 };
      pieces.set(own, piece);
    }
    piece.box.expandByPoint(p[0].fromBufferAttribute(at, i));
  }
  const middle = new THREE.Vector3();
  for (let t = 0; t + 2 < total; t += 3) {
    for (let k = 0; k < 3; k++) corner[k] = index?.getX(t + k) ?? t + k;
    const piece = pieces.get(of(corner[0] as number)) as Piece;
    piece.box.getCenter(middle);
    for (let k = 0; k < 3; k++)
      (p[k] as THREE.Vector3).fromBufferAttribute(at, corner[k] as number).sub(middle);
    piece.volume += face.crossVectors(p[1], p[2]).dot(p[0]) / 6;
    piece.area += face.crossVectors(ab.subVectors(p[1], p[0]), ac.subVectors(p[2], p[0])).length() / 2;
  }
  const wide = new Map<number, number>();
  for (const [root, piece] of pieces) wide.set(root, lineOn(thickness(piece) * metres, options.crowd));

  const out = new Float32Array(at.count * 3);
  const width = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) {
    const o = (place[i] as number) * 3;
    p[0]
      .fromArray(sum, o)
      .normalize()
      .toArray(out, i * 3);
    width[i] = wide.get(of(i)) ?? 0;
  }
  return { out, width };
}

/**
 * The shape with its contour in one geometry, so that both cost one drawing: behind the corners of the
 * surface follow the same corners again, with faces turned inside out. `skip` leaves out lamps.
 * `drawContour` (contour.ts) moves them outwards.
 */
export function withContour<T extends THREE.BufferGeometry>(
  geometry: T,
  options: PieceOptions & { readonly skip?: (corner: number) => boolean } = {},
): T {
  const { out, width } = edgesOf(geometry, options);
  const corners = geometry.getAttribute('position').count;
  const again = new Int32Array(corners).fill(-1);
  const from: number[] = [];
  const faces: number[] = [];
  const total = cornersOf(geometry);
  for (let i = 0; i < total; i++) faces.push(geometry.index?.getX(i) ?? i);
  for (let t = 0; t + 2 < total; t += 3) {
    const turned = [faces[t], faces[t + 2], faces[t + 1]] as [number, number, number];
    if (turned.some((c) => !width[c] || options.skip?.(c))) continue;
    for (const c of turned) {
      if (again[c] === -1) again[c] = corners + from.push(c) - 1;
      faces.push(again[c] as number);
    }
  }
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    const size = attr.itemSize;
    // Through the getters: files may hold packed or interleaved numbers.
    const data = new Float32Array((corners + from.length) * size);
    for (let i = 0; i < corners + from.length; i++) {
      const c = i < corners ? i : (from[i - corners] as number);
      for (let k = 0; k < size; k++)
        data[i * size + k] =
          name === 'normal' && i >= corners ? (out[c * 3 + k] as number) : attr.getComponent(c, k);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const line = new Float32Array(corners + from.length);
  from.forEach((c, i) => {
    line[corners + i] = width[c] as number;
  });
  geometry.setAttribute(CONTOUR, new THREE.BufferAttribute(line, 1));
  geometry.setIndex(faces);
  geometry.userData[SURFACE] = total;
  return geometry;
}

const SURFACE = 'inkSurface';

/** For the shadow pass, before and after it: the contour throws no shadow, so it is not drawn there. */
export function showContour(geometry: THREE.BufferGeometry, shown: boolean): void {
  const surface = geometry.userData[SURFACE] as number | undefined;
  if (surface !== undefined) geometry.setDrawRange(0, shown ? Number.POSITIVE_INFINITY : surface);
}
