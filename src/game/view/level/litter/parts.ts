/** The small parts from `scripts/blender/litter.py`: hard-edged, lying on y = 0, about their middle. */
import * as THREE from 'three/webgpu';
import data from './litter.kit?raw';
import type { LitterPart, PartPaint } from './litterTable.data';

interface KitPart {
  /** Coordinates in tenths of a millimetre. */
  readonly v: readonly number[];
  /** Corners, three per triangle. */
  readonly f: readonly number[];
  /** Paint slot per triangle. */
  readonly s: string;
  /** Shade per corner, 0 to f. */
  readonly a: string;
}

const kit: Readonly<Record<string, KitPart>> = JSON.parse(data);
const METRES = 1e-4;
/** What the darkest corner loses. */
const SHADE = 0.6;

const kitPart = (id: LitterPart): KitPart => {
  const part = kit[id];
  if (!part) throw new Error(`Missing litter part ${id}`);
  return part;
};

export interface PartSize {
  readonly halfX: number;
  readonly halfZ: number;
  readonly height: number;
  readonly triangles: number;
}

/** Size in metres at scale 1. */
export function partSize(id: LitterPart): PartSize {
  const { v, f } = kitPart(id);
  let [halfX, halfZ, height] = [0, 0, 0];
  for (let i = 0; i < v.length; i += 3) {
    halfX = Math.max(halfX, Math.abs(v[i] ?? 0) * METRES);
    height = Math.max(height, (v[i + 1] ?? 0) * METRES);
    halfZ = Math.max(halfZ, Math.abs(v[i + 2] ?? 0) * METRES);
  }
  return { halfX, halfZ, height, triangles: f.length / 3 };
}

/** One part in the colours of a Zone. The caller owns the geometry. */
export function buildPart(id: LitterPart, paint: PartPaint): THREE.BufferGeometry {
  const { v, f, s, a } = kitPart(id);
  const position = new Float32Array(f.length * 3);
  const colour = new Float32Array(f.length * 3);
  const paints = paint.map((hex) => new THREE.Color(hex));
  f.forEach((corner, i) => {
    const tone = paints[Number(s[Math.floor(i / 3)])];
    if (!tone) throw new Error(`Litter part ${id} has no paint for one of its slots`);
    const light = 1 - (SHADE * Number.parseInt(a[i] ?? '0', 16)) / 15;
    for (let k = 0; k < 3; k++) position[3 * i + k] = (v[3 * corner + k] ?? 0) * METRES;
    colour.set([tone.r * light, tone.g * light, tone.b * light], 3 * i);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.name = `litter-${id}`;
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
