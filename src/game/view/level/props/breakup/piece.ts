/** One piece ready to draw and to fly: its shape about its own middle, its box, its weight and its sound. */
import * as THREE from 'three/webgpu';
import type { PropKind } from '../../../../../sim/level';
import type { ZonePalette } from '../../harmony/zonePalettes';
import { DETAIL, FX } from '../../kit/partKit';
import { viewRng } from '../../rng';
import { cutApart, type RawPiece } from './cut';
import type { Finish } from './sheet';
import { boxOf, middleOf, readSoup, type Soup, sizeOf, triangles } from './soup';

export type PieceMaterial = 'sheet' | 'block' | 'glass';

export interface Piece {
  readonly geometry: THREE.BufferGeometry;
  /** Half sizes along its own axes, in metres. */
  readonly half: THREE.Vector3;
  /** Where it sat in the model, and how it was turned there. */
  readonly home: THREE.Vector3;
  readonly turn: THREE.Quaternion;
  readonly material: PieceMaterial;
  /** 0 a chip or a thin sheet, 1 a heavy block. */
  readonly weight: number;
  /** Axis of a drum, or -1. */
  readonly round: -1 | 0 | 1 | 2;
  readonly chip: boolean;
}

/** Paint of model files is this much brighter in dark Zones, as in their own material. */
const BRIGHT = 1.2;

const finish = (hex: number, by: number, rough: number, metal: number): Finish => {
  const c = new THREE.Color(hex);
  return { colour: [c.r * by, c.g * by, c.b * by], rough, metal };
};

/** Axes along which the shape is longest and thinnest. Only used where the plain box is a bad fit. */
function mainAxes(at: readonly number[]): THREE.Matrix4 {
  const n = at.length / 3;
  const mean = [0, 0, 0];
  for (let i = 0; i < at.length; i++) mean[i % 3] = (mean[i % 3] as number) + (at[i] as number) / n;
  const c = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let o = 0; o < at.length; o += 3)
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++)
        c[a * 3 + b] =
          (c[a * 3 + b] as number) +
          ((at[o + a] as number) - (mean[a] as number)) * ((at[o + b] as number) - (mean[b] as number));
  const spread = (v: THREE.Vector3): THREE.Vector3 =>
    new THREE.Vector3(
      (c[0] as number) * v.x + (c[1] as number) * v.y + (c[2] as number) * v.z,
      (c[3] as number) * v.x + (c[4] as number) * v.y + (c[5] as number) * v.z,
      (c[6] as number) * v.x + (c[7] as number) * v.y + (c[8] as number) * v.z,
    );
  // The longest axis by repeated spreading, the next one square to it.
  const strongest = (start: THREE.Vector3, off?: THREE.Vector3): THREE.Vector3 => {
    let v = start;
    for (let i = 0; i < 40; i++) {
      v = spread(v);
      if (off) v.addScaledVector(off, -v.dot(off));
      if (v.lengthSq() < 1e-18) return start;
      v.normalize();
    }
    return v;
  };
  const x = strongest(new THREE.Vector3(0.61, 0.53, 0.59).normalize());
  const aside = new THREE.Vector3(0.31, -0.72, 0.62).cross(x).normalize();
  const y = strongest(aside, x);
  y.addScaledVector(x, -y.dot(x)).normalize();
  return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
}

const volume = (at: readonly number[]): number =>
  sizeOf(boxOf(at)).reduce((v, s) => v * Math.max(s, 0.02), 1);

function geometryOf(soup: Soup): THREE.BufferGeometry {
  const count = triangles(soup) * 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(soup.at), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(soup.colour), 3));
  geometry.computeVertexNormals();
  const surf = new Float32Array(count * 4);
  const mat = new Float32Array(count);
  const uv = new Float32Array(count * 2);
  const p = geometry.getAttribute('position');
  const n = geometry.getAttribute('normal');
  for (let i = 0; i < count; i++) {
    const t = Math.floor(i / 3);
    const metal = soup.metal[t] as number;
    surf.set([0, soup.rough[t] as number, metal, FX.NONE], i * 4);
    mat[i] = metal > 0.35 ? DETAIL.RUST : DETAIL.PLASTIC;
    const [x, y, z] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    // Two units per metre, as in the kit.
    uv[i * 2] = (x > z && x > y ? p.getZ(i) : p.getX(i)) * 2;
    uv[i * 2 + 1] = (y >= x && y > z ? p.getZ(i) : p.getY(i)) * 2;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4));
  geometry.setAttribute('aMat', new THREE.BufferAttribute(mat, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

function finished({ soup, round, glass, chip }: RawPiece): Piece {
  const turn = new THREE.Quaternion();
  if (!round && !chip) {
    const axes = mainAxes(soup.at);
    const v = new THREE.Vector3();
    const turned = [...soup.at];
    const back = axes.clone().transpose();
    for (let o = 0; o < turned.length; o += 3) v.fromArray(turned, o).applyMatrix4(back).toArray(turned, o);
    if (volume(turned) < volume(soup.at) * 0.72) {
      soup.at.splice(0, soup.at.length, ...turned);
      turn.setFromRotationMatrix(axes);
    }
  }
  const box = boxOf(soup.at);
  const middle = middleOf(box);
  for (let i = 0; i < soup.at.length; i++) soup.at[i] = (soup.at[i] as number) - (middle[i % 3] as number);
  const size = sizeOf(box);
  const thin = Math.min(...size);
  if (round) {
    // A drum rolls on its corners: the farthest one is its radius.
    const [a, b] = [round % 3, (round + 1) % 3];
    let far = 0;
    for (let o = 0; o < soup.at.length; o += 3)
      far = Math.max(far, Math.hypot(soup.at[o + a] as number, soup.at[o + b] as number));
    size[a] = size[b] = far * 2;
  }
  const bulk = size[0] * size[1] * size[2];
  return {
    geometry: geometryOf(soup),
    half: new THREE.Vector3(...size).multiplyScalar(0.5).max(new THREE.Vector3(0.006, 0.006, 0.006)),
    home: new THREE.Vector3(...middle).applyQuaternion(turn),
    turn,
    material: glass ? 'glass' : thin < 0.12 ? 'sheet' : 'block',
    // Most of a bent sheet's box is air.
    weight: chip ? 0 : Math.min(1, bulk * (round ? 5 : thin < 0.2 ? 3 : 12)),
    round: (round - 1) as Piece['round'],
    chip,
  };
}

/** The pieces of one model in the colours it stands there with. The caller owns the geometries. */
export function piecesOf(
  model: THREE.BufferGeometry,
  kind: PropKind,
  palette: ZonePalette | undefined,
  few: boolean,
  seed: number,
): Piece[] {
  const pale = palette?.pale ?? false;
  const soup = readSoup(model, pale ? 1 : BRIGHT);
  if (!triangles(soup)) return [];
  return cutApart(soup, {
    most: few ? 5 : 9,
    chips: few ? 1 : 3,
    draw: viewRng(seed ^ (kind.length * 7919 + kind.charCodeAt(0) * 131)),
    bare: finish(palette?.metal ?? 0x8b9096, 0.9, 0.42, pale ? 0.42 : 0.8),
    inside: finish(palette?.ink ?? 0x111214, pale ? 1 : 1.5, 0.7, 0.15),
  }).map(finished);
}
