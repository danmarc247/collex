/**
 * Where things meet the floor: a tight dark line under the edge of every prop, lamp post and station, and a soft
 * dirt halo round it. On a white floor the key shadow alone is too light to hold an object down. One draw call
 * for a whole level; the quads never change except when a prop breaks.
 */
import {
  attribute,
  float,
  length,
  max,
  min,
  mx_noise_float,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { FIXTURES } from '../lights/fixtureBuilders';
import type { ZonePalette } from './zonePalettes';

/** Metres. */
const HALO = 0.42;
const POLE = 0.13;
/** Half the foot of what stands on the floor by itself. */
const FOOT = 0.3;
const HEIGHT = 0.017;
const STRENGTH = { pale: 0.8, dark: 0.8 } as const;

/** Half sizes of what stands on the floor, and the middle of it, in the space of the model. */
export interface Footprint {
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
}

/** Outline of the lowest 15 cm: a lamp on a post stands on its foot, not on its head. */
export function footprintOf(geometry: THREE.BufferGeometry): Footprint | null {
  const p = geometry.getAttribute('position');
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.15) continue;
    x0 = Math.min(x0, p.getX(i));
    x1 = Math.max(x1, p.getX(i));
    z0 = Math.min(z0, p.getZ(i));
    z1 = Math.max(z1, p.getZ(i));
  }
  if (x0 > x1) return null;
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, halfX: (x1 - x0) / 2, halfZ: (z1 - z0) / 2 };
}

export const scaled = (f: Footprint | null, by: number): Footprint | null =>
  f && { x: f.x * by, z: f.z * by, halfX: f.halfX * by, halfZ: f.halfZ * by };

export interface GroundContact {
  readonly mesh: THREE.Mesh;
  /** Takes away the contact of prop `index`. */
  hide(index: number): void;
  dispose(): void;
}

export function createGroundContact(
  level: Pick<Level, 'props' | 'lights'>,
  footprints: ReadonlyMap<string, Footprint | null>,
  palette: ZonePalette,
): GroundContact | null {
  const spots: { x: number; z: number; yaw: number; foot: Footprint; prop: number }[] = [];
  level.props.forEach((p, prop) => {
    // By kind, or for one prop where its kind has several models.
    const foot = footprints.get(`${p.kind}#${prop}`) ?? footprints.get(p.kind);
    if (foot) spots.push({ x: p.x, z: p.z, yaw: p.yaw ?? (p.rot * Math.PI) / 2, foot, prop });
  });
  for (const l of level.lights ?? []) {
    const half = FIXTURES[l.kind].anchor === 'ground' ? FOOT : FIXTURES[l.kind].poleTop === null ? 0 : POLE;
    if (half)
      spots.push({ x: l.x, z: l.z, yaw: 0, foot: { x: 0, z: 0, halfX: half, halfZ: half }, prop: -1 });
  }
  if (!spots.length) return null;

  const batch = new QuadBatch(spots.length, [
    { name: 'aSpot', size: 4 },
    { name: 'aHalf', size: 2 },
  ]);
  const slots = new Map<number, number>();
  spots.forEach(({ x, z, yaw, foot, prop }, i) => {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    batch.set('aSpot', i, x + foot.x * c + foot.z * s, z - foot.x * s + foot.z * c, c, s);
    batch.set('aHalf', i, foot.halfX, foot.halfZ);
    if (prop >= 0) slots.set(prop, i);
  });

  const spot = attribute<'vec4'>('aSpot', 'vec4');
  const half = attribute<'vec2'>('aHalf', 'vec2');
  const corner = cornerAttr();
  const at = vec2(corner.x.mul(2), corner.y.mul(2).sub(1)).mul(half.add(HALO));
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    // The corners of a quad batch run clockwise seen from above.
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  material.name = 'ground-contact';
  // A hidden spot has no size, so its quad covers no pixel.
  const alive = half.x.greaterThan(0).select(float(1), float(0));
  material.positionNode = vec3(
    spot.x.add(at.x.mul(spot.z).add(at.y.mul(spot.w)).mul(alive)),
    HEIGHT,
    spot.y.add(at.y.mul(spot.z).sub(at.x.mul(spot.w)).mul(alive)),
  );
  const local = at.toVarying();
  const box = half.toVarying();
  // Distance to a box with rounded corners, negative inside.
  const round = min(box.x, box.y).mul(0.35);
  const q = local.abs().sub(box.sub(round));
  const grime = mx_noise_float(vec3(local.mul(7), spot.x.toVarying())).mul(0.05);
  const d = length(max(q, 0))
    .add(min(max(q.x, q.y), 0))
    .sub(round)
    .add(grime);
  const line = smoothstep(0, 0.13, d).oneMinus();
  const halo = smoothstep(-0.05, HALO - 0.05, d)
    .oneMinus()
    .pow(2.2)
    .mul(0.7);
  material.colorNode = uniform(new THREE.Color(palette.ink));
  material.opacityNode = max(line, halo).mul(palette.pale ? STRENGTH.pale : STRENGTH.dark);
  const mesh = quadMesh(batch, material, 'ground-contact');
  // Under attack marks and light pools, which are drawn in the same pass.
  mesh.renderOrder = -1;
  return {
    mesh,
    hide(index) {
      const slot = slots.get(index);
      if (slot === undefined) return;
      batch.set('aHalf', slot, 0, 0);
      batch.touch('aHalf');
    },
    dispose() {
      batch.dispose();
      material.dispose();
    },
  };
}
