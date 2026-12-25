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
import type { Level, PropKind } from '../../../../sim/level';
import { instanceCapacity } from '../../instances';
import { DETAIL, PartKit } from '../kit/partKit';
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
  cull(
    camera: THREE.Camera,
    focusX: number,
    focusZ: number,
    shadowRadius: number,
    sharedFrustum?: THREE.Frustum,
  ): void;
  dispose(): void;
}

export interface PropOverride {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/** Metres added to a prop's bounding radius, so nothing pops at the screen edge. */
const CULL_MARGIN = 1;
/** Extra frustum margin so off-screen props whose ~1.7m key-light shadows enter view stay drawn. */
const SHADOW_CAST_MARGIN = 2.5;
/**
 * Cap the unconditional focus-circle retention radius so widening the key-light shadow box
 * (36m halfSize -> 56m reach) does not pull hundreds of off-screen props behind the camera.
 * Props beyond this radius are still kept whenever they (or their shadow) intersect the frustum.
 */
const MAX_FOCUS_SHADOW_RADIUS = 22;
const RUBBLE_OVERLAY_CAPACITY = 256;

function buildRubbleOverlayGeometry(): THREE.BufferGeometry {
  const k = new PartKit();
  const chips: readonly [number, number, number, number, number, number, number, number, number, number][] = [
    [0.44, 0.025, 0.09, -0.14, 0.0, 0.08, 0.35, 0.04, 0x6a4f30, DETAIL.PLYWOOD],
    [0.36, 0.022, 0.08, 0.16, 0.0, -0.09, -0.6, -0.05, 0x9a7648, DETAIL.PLYWOOD],
    [0.28, 0.03, 0.12, -0.04, 0.01, -0.18, 1.15, 0.06, 0x4a5058, DETAIL.RUST],
    [0.22, 0.02, 0.1, 0.24, 0.0, 0.16, 0.85, -0.04, 0x24282d, DETAIL.NONE],
    [0.18, 0.018, 0.14, -0.25, 0.0, -0.05, -1.35, 0.05, 0x55575a, DETAIL.NONE],
    [0.32, 0.02, 0.07, 0.03, 0.01, 0.2, 2.1, 0.03, 0x3e3a34, DETAIL.PLYWOOD],
  ];
  for (const [w, h, d, x, y, z, yaw, tilt, color, detail] of chips) {
    k.box(w, h, d, x, y, z, color, { roughness: 0.88, metalness: 0.15, detail, rot: [tilt, yaw, 0] });
  }
  return k.build();
}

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
    const mesh = new THREE.InstancedMesh(geo, ov ? ov.material : material, instanceCapacity(list.length));
    mesh.count = list.length;
    mesh.name = `prop-${kind}`;
    mesh.castShadow = kind !== 'rubble';
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const home = new Float32Array(list.length * 16);
    list.forEach((propIndex, slot) => {
      const p = level.props[propIndex];
      if (!p) return;
      q.setFromAxisAngle(up, p.yaw ?? (p.rot * Math.PI) / 2);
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

  const rubbleGeo = buildRubbleOverlayGeometry();
  ownedGeos.push(rubbleGeo);
  const rubbleOverlay = new THREE.InstancedMesh(rubbleGeo, material, RUBBLE_OVERLAY_CAPACITY);
  rubbleOverlay.name = 'prop-rubble-overlay';
  rubbleOverlay.castShadow = false;
  rubbleOverlay.receiveShadow = true;
  rubbleOverlay.frustumCulled = false;
  rubbleOverlay.count = 0;
  rubbleOverlay.visible = false;
  rubbleOverlay.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  meshes.push(rubbleOverlay);
  let rubbleWriteCursor = 0;
  let rubbleCount = 0;

  const stampRubble = (propIndex: number) => {
    const p = level.props[propIndex];
    if (!p) return;
    const slot = rubbleWriteCursor;
    rubbleWriteCursor = (rubbleWriteCursor + 1) % RUBBLE_OVERLAY_CAPACITY;
    rubbleCount = Math.min(RUBBLE_OVERLAY_CAPACITY, rubbleCount + 1);
    const yaw = (p.rot * Math.PI) / 2 + ((propIndex % 7) - 3) * 0.27;
    const scaleXZ = 0.88 + (propIndex % 5) * 0.06;
    q.setFromAxisAngle(up, yaw);
    pos.set(p.x, 0.005, p.z);
    one.set(scaleXZ, 1, scaleXZ);
    m.compose(pos, q, one);
    one.set(1, 1, 1);
    rubbleOverlay.setMatrixAt(slot, m);
    rubbleOverlay.count = rubbleCount;
    rubbleOverlay.visible = rubbleCount > 0;
    rubbleOverlay.instanceMatrix.clearUpdateRanges();
    rubbleOverlay.instanceMatrix.addUpdateRange(0, rubbleCount * 16);
    rubbleOverlay.instanceMatrix.needsUpdate = true;
  };

  /** Writes the shown slots of a batch into its instance buffer, front-packed. */
  const write = (b: KindBatch) => {
    const out = b.mesh.instanceMatrix.array;
    const home = b.home;
    const shown = b.shown;
    for (let i = 0; i < shown.length; i++) {
      const from = (shown[i] as number) * 16;
      const to = i * 16;
      for (let k = 0; k < 16; k++) out[to + k] = home[from + k] as number;
    }
    b.mesh.count = shown.length;
    b.mesh.visible = shown.length > 0;
    if (shown.length > 0) {
      b.mesh.instanceMatrix.clearUpdateRanges();
      b.mesh.instanceMatrix.addUpdateRange(0, shown.length * 16);
      b.mesh.instanceMatrix.needsUpdate = true;
    }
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
    stampRubble(index);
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
    cull(camera, focusX, focusZ, shadowRadius, sharedFrustum) {
      let activeFrustum = sharedFrustum;
      if (!activeFrustum) {
        camera.updateMatrixWorld();
        viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(viewProjection, camera.coordinateSystem, camera.reversedDepth);
        activeFrustum = frustum;
      }
      const focusShadowRadius = Math.min(shadowRadius, MAX_FOCUS_SHADOW_RADIUS);
      let total = 0;
      for (const b of batches) {
        next.length = 0;
        const reach = focusShadowRadius + b.radius;
        const reachSq = reach * reach;
        sphere.radius = b.radius + CULL_MARGIN + SHADOW_CAST_MARGIN;
        for (let slot = 0; slot < b.props.length; slot++) {
          const propIndex = b.props[slot] ?? -1;
          if (alive[propIndex] !== 1) continue;
          const x = b.home[slot * 16 + 12] ?? 0;
          const z = b.home[slot * 16 + 14] ?? 0;
          const dx = x - focusX;
          const dz = z - focusZ;
          if (dx * dx + dz * dz > reachSq) {
            sphere.center.set(x, b.centerY, z);
            if (!activeFrustum.intersectsSphere(sphere)) continue;
          }
          next.push(slot);
        }
        total += next.length;
        let same = next.length === b.shown.length;
        for (let i = 0; same && i < next.length; i++) same = next[i] === b.shown[i];
        if (same) continue;
        b.shown.length = next.length;
        for (let i = 0; i < next.length; i++) b.shown[i] = next[i] as number;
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
