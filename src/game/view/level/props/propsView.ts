/**
 * Props view: every level prop as one InstancedMesh per kind, all sharing the kit material.
 *
 * Instance transform: position (x, 0, z), rotation `rot` quarter turns about y. A broken prop
 * (`propBreak` event, kind `${kind}#${index}`) collapses its instance to zero scale; nothing is
 * spawned here (debris belongs to the effects view).
 */
import * as THREE from 'three/webgpu';
import type { Level, PropKind } from '../../../../sim/level/schema';
import { buildPropGeometry } from './propBuilders';

export interface PropsPart {
  readonly meshes: THREE.InstancedMesh[];
  /** Number of prop instances. */
  readonly count: number;
  /** Hides prop `index` (index into level.props). Returns false if unknown. */
  hide(index: number): boolean;
  /** Hides a prop by a propBreak kind string `${kind}#${index}`. */
  breakByTag(tag: string): boolean;
  dispose(): void;
}

export interface PropOverride {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function createProps(
  level: Level,
  material: THREE.Material,
  overrides: Partial<Record<PropKind, PropOverride>> = {},
): PropsPart {
  const byKind = new Map<PropKind, number[]>();
  level.props.forEach((p, i) => {
    const list = byKind.get(p.kind) ?? [];
    list.push(i);
    byKind.set(p.kind, list);
  });
  const meshes: THREE.InstancedMesh[] = [];
  const slotMesh: (THREE.InstancedMesh | undefined)[] = [];
  const slotIndex: number[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const kinds = [...byKind.keys()].sort();
  const ownedGeos: THREE.BufferGeometry[] = [];
  for (const kind of kinds) {
    const list = byKind.get(kind) ?? [];
    const ov = overrides[kind];
    const geo = ov ? ov.geometry : buildPropGeometry(kind);
    if (!ov) ownedGeos.push(geo);
    const mesh = new THREE.InstancedMesh(geo, ov ? ov.material : material, list.length);
    mesh.name = `prop-${kind}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    list.forEach((propIndex, slot) => {
      const p = level.props[propIndex];
      if (!p) return;
      q.setFromAxisAngle(up, (p.rot * Math.PI) / 2);
      pos.set(p.x, 0, p.z);
      m.compose(pos, q, one);
      mesh.setMatrixAt(slot, m);
      slotMesh[propIndex] = mesh;
      slotIndex[propIndex] = slot;
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    meshes.push(mesh);
  }
  const hide = (index: number) => {
    const mesh = slotMesh[index];
    const slot = slotIndex[index];
    if (!mesh || slot === undefined) return false;
    mesh.setMatrixAt(slot, ZERO);
    mesh.instanceMatrix.needsUpdate = true;
    return true;
  };
  return {
    meshes,
    count: level.props.length,
    hide,
    breakByTag(tag) {
      const hashAt = tag.lastIndexOf('#');
      if (hashAt < 0) return false;
      const index = Number.parseInt(tag.slice(hashAt + 1), 10);
      return Number.isFinite(index) ? hide(index) : false;
    },
    dispose() {
      for (const geo of ownedGeos) geo.dispose();
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
