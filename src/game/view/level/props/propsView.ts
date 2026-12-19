/**
 * Props view: every level prop as one InstancedMesh per kind, all sharing the kit material.
 *
 * Instance transform: position (x, 0, z), rotation `rot` quarter turns about y. A broken prop
 * (`propBreak` event, kind `${kind}#${index}`) is dropped from its mesh; nothing is spawned
 * here (debris belongs to the effects view).
 *
 * A sector holds several hundred props, but the camera sees a few dozen. three.js culls an
 * InstancedMesh only as a whole, so `cull()` keeps the instance buffer of each kind down to
 * the props that can show up in this frame: those inside the camera frustum and those close
 * enough to the focus to throw a shadow into the key light's shadow box. Without it a sector
 * drew every prop of the level in the colour pass and again in the shadow pass.
 */
import * as THREE from 'three/webgpu';
import type { Level, PropKind } from '../../../../sim/level/schema';
import { buildPropGeometry } from './propBuilders';

export interface PropsPart {
  readonly meshes: THREE.InstancedMesh[];
  /** Number of prop instances in the level (broken ones included). */
  readonly count: number;
  /** Number of prop instances drawn after the last `cull()` (all unbroken ones before it). */
  readonly drawn: number;
  /** Hides prop `index` (index into level.props). Returns false if unknown. */
  hide(index: number): boolean;
  /** Hides a prop by a propBreak kind string `${kind}#${index}`. */
  breakByTag(tag: string): boolean;
  /**
   * Keeps only the props the camera can see or that stand within `shadowRadius` metres of the
   * focus. Cheap enough for every frame; the instance buffers upload only when the set changes.
   */
  cull(camera: THREE.Camera, focusX: number, focusZ: number, shadowRadius: number): void;
  dispose(): void;
}

export interface PropOverride {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/** Metres added to a prop's bounding radius, so nothing pops at the screen edge. */
const CULL_MARGIN = 1;

/** One prop kind: its mesh and the level props it draws, in `level.props` order. */
interface KindBatch {
  mesh: THREE.InstancedMesh;
  /** Index into level.props per slot. */
  props: number[];
  /** Instance matrix per slot, 16 floats each. */
  home: Float32Array;
  /** Slots drawn right now, ascending. */
  shown: number[];
  /** Bounding sphere of the geometry about the instance origin (y offset and radius). */
  centerY: number;
  radius: number;
}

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
  const batches: KindBatch[] = [];
  const batchOf: (KindBatch | undefined)[] = [];
  const alive = new Uint8Array(level.props.length).fill(1);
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
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const home = new Float32Array(list.length * 16);
    list.forEach((propIndex, slot) => {
      const p = level.props[propIndex];
      if (!p) return;
      q.setFromAxisAngle(up, (p.rot * Math.PI) / 2);
      pos.set(p.x, 0, p.z);
      m.compose(pos, q, one);
      m.toArray(home, slot * 16);
      mesh.setMatrixAt(slot, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    // Covers every instance of the level: stays valid whichever subset is drawn.
    mesh.computeBoundingSphere();
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const sphere = geo.boundingSphere;
    const batch: KindBatch = {
      mesh,
      props: list,
      home,
      shown: list.map((_, slot) => slot),
      centerY: sphere?.center.y ?? 0,
      // The sphere centre may sit off the pivot; its horizontal offset widens the radius.
      radius: (sphere?.radius ?? 1) + Math.hypot(sphere?.center.x ?? 0, sphere?.center.z ?? 0),
    };
    for (const propIndex of list) batchOf[propIndex] = batch;
    batches.push(batch);
    meshes.push(mesh);
  }

  let drawn = level.props.length;

  /** Writes the shown slots of a batch into its instance buffer, front-packed. */
  const write = (b: KindBatch) => {
    const out = b.mesh.instanceMatrix.array;
    for (let i = 0; i < b.shown.length; i++) {
      const from = (b.shown[i] ?? 0) * 16;
      for (let k = 0; k < 16; k++) out[i * 16 + k] = b.home[from + k] ?? 0;
    }
    b.mesh.count = b.shown.length;
    b.mesh.visible = b.shown.length > 0;
    b.mesh.instanceMatrix.needsUpdate = true;
  };

  const hide = (index: number) => {
    const b = batchOf[index];
    if (!b) return false;
    if (alive[index] === 0) return true;
    alive[index] = 0;
    const slot = b.props.indexOf(index);
    const at = b.shown.indexOf(slot);
    if (at >= 0) {
      b.shown.splice(at, 1);
      drawn--;
      write(b);
    }
    return true;
  };

  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  const next: number[] = [];

  return {
    meshes,
    count: level.props.length,
    get drawn() {
      return drawn;
    },
    hide,
    breakByTag(tag) {
      const hashAt = tag.lastIndexOf('#');
      if (hashAt < 0) return false;
      const index = Number.parseInt(tag.slice(hashAt + 1), 10);
      return Number.isFinite(index) ? hide(index) : false;
    },
    cull(camera, focusX, focusZ, shadowRadius) {
      camera.updateMatrixWorld();
      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProjection, camera.coordinateSystem, camera.reversedDepth);
      let total = 0;
      for (const b of batches) {
        next.length = 0;
        const reach = shadowRadius + b.radius;
        sphere.radius = b.radius + CULL_MARGIN;
        for (let slot = 0; slot < b.props.length; slot++) {
          const propIndex = b.props[slot] ?? -1;
          if (alive[propIndex] !== 1) continue;
          const x = b.home[slot * 16 + 12] ?? 0;
          const z = b.home[slot * 16 + 14] ?? 0;
          const dx = x - focusX;
          const dz = z - focusZ;
          if (dx * dx + dz * dz > reach * reach) {
            sphere.center.set(x, b.centerY, z);
            if (!frustum.intersectsSphere(sphere)) continue;
          }
          next.push(slot);
        }
        total += next.length;
        let same = next.length === b.shown.length;
        for (let i = 0; same && i < next.length; i++) same = next[i] === b.shown[i];
        if (same) continue;
        b.shown = next.slice();
        write(b);
      }
      drawn = total;
    },
    dispose() {
      for (const geo of ownedGeos) geo.dispose();
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
