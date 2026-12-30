/** The parts of a figure as one geometry: every corner knows its joint, what it is made of and whether it casts. */
import * as THREE from 'three/webgpu';
import { twoFinishes } from '../ink/finishes';
import type { Finish } from './finish';
import { PIECE } from './pieceSurface';
import { SKIN } from './skin/surface';

export interface Joint {
  readonly key: string;
  readonly geometry: THREE.BufferGeometry;
  /** Lower-detail geometry in the same bone space. */
  readonly crowdGeometry?: THREE.BufferGeometry;
  readonly finish: Finish;
  /** How many of it one figure has. */
  readonly copies: number;
  readonly castShadow: boolean;
  /** How far each corner lags behind its joint (secondary/weights.ts). */
  readonly sway?: Float32Array | null;
  readonly crowdSway?: Float32Array | null;
}

const FINISH: Readonly<Record<Finish, number>> = { dark: 0, plate: 1, optic: 2 };
/** Whether the pieces carry their own finish (pieceSurface.ts). Then `finishes` says nothing about them. */
export const pieced = (joints: readonly Joint[]) =>
  joints.every((j) => j.geometry.hasAttribute(PIECE.finish));

/** Joins the geometries. The attribute `joint` holds: number of the joint, finish, casts a shadow, sway. */
export function joined(joints: readonly Joint[]): THREE.InstancedBufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const cavity: number[] = [];
  const color: number[] = [];
  const surface: number[] = [];
  const own = pieced(joints);
  /** Bodies with textures of their own (skin/). Lamps have no place on them. */
  const textured = joints.some((j) => j.geometry.hasAttribute(SKIN));
  const place: number[] = [];
  const skin: number[] = [];
  const joint: number[] = [];
  const detail: number[] = [];
  const index: number[] = [];
  let slot = 0;
  for (const { geometry, crowdGeometry, finish, copies, castShadow, sway, crowdSway } of joints) {
    for (let c = 0; c < copies; c++, slot++) {
      for (let level = 0; level < (crowdGeometry ? 2 : 1); level++) {
        const source = level === 0 ? geometry : crowdGeometry;
        if (!source) continue;
        const p = source.getAttribute('position');
        const n = source.getAttribute('normal');
        const ao = source.getAttribute('cavity');
        const rgb = source.getAttribute(PIECE.color);
        const pbr = source.getAttribute(PIECE.finish);
        const at = source.getAttribute('uv');
        const of = source.getAttribute(SKIN);
        const first = position.length / 3;
        for (let i = 0; i < p.count; i++) {
          position.push(p.getX(i), p.getY(i), p.getZ(i));
          normal.push(n.getX(i), n.getY(i), n.getZ(i));
          if (own) {
            color.push(rgb.getX(i), rgb.getY(i), rgb.getZ(i));
            surface.push(pbr.getX(i), pbr.getY(i), pbr.getZ(i));
          } else cavity.push(ao?.getX(i) ?? 1);
          if (textured) {
            place.push(at?.getX(i) ?? 0, at?.getY(i) ?? 0);
            skin.push(of?.getX(i) ?? 0, of?.getY(i) ?? 1, of?.getZ(i) ?? 0);
          }
          joint.push(slot, FINISH[finish], castShadow ? 1 : 0, (level === 0 ? sway : crowdSway)?.[i] ?? 0);
          detail.push(level);
        }
        const corners = source.index?.count ?? p.count;
        for (let i = 0; i < corners; i++) index.push(first + (source.index?.getX(i) ?? i));
      }
    }
  }
  const out = new THREE.InstancedBufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  if (own) {
    out.setAttribute(PIECE.color, new THREE.Float32BufferAttribute(color, 3));
    out.setAttribute(PIECE.finish, new THREE.Float32BufferAttribute(surface, 3));
  } else out.setAttribute('cavity', new THREE.Float32BufferAttribute(cavity, 1));
  if (textured) {
    out.setAttribute('uv', new THREE.Float32BufferAttribute(place, 2));
    out.setAttribute(SKIN, new THREE.Float32BufferAttribute(skin, 3));
  }
  out.setAttribute('joint', new THREE.Float32BufferAttribute(joint, 4));
  out.setAttribute('aDetail', new THREE.Float32BufferAttribute(detail, 1));
  out.setIndex(index);
  if (own) twoFinishes(out, { name: PIECE.finish, skip: lampsOf(out) });
  return out;
}

/** Tells the corners of lamps. */
export function lampsOf(g: THREE.BufferGeometry): (corner: number) => boolean {
  const joint = g.getAttribute('joint');
  const own = g.getAttribute(PIECE.finish);
  return (i) => joint.getY(i) === FINISH.optic || (own?.getZ(i) ?? 0) > 0;
}
