/**
 * Props view: collapses shared-material kit props into ONE THREE.BatchedMesh draw call,
 * keeping GLB-overridden kinds and non-shadow-casting rubble on per-kind InstancedMeshes.
 *
 * Instance transform: position (x, 0, z), rotation `rot` quarter turns about y. A broken prop
 * (`propBreak` event, kind `${kind}#${index}`) is dropped from its mesh; nothing is spawned
 * here (debris belongs to the effects view).
 *
 * A sector holds several hundred props, but the camera sees a few dozen. `cull()` toggles
 * BatchedMesh per-instance visibility (zero matrix buffer repacking) and keeps InstancedMesh
 * buffers packed to the props inside the camera frustum or close enough to the focus to cast
 * a shadow into the key light's shadow box.
 */
import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level, PropKind } from '../../../../sim/level';
import { instanceCapacity } from '../../instances';
import { type HarmonyRole, recolour } from '../harmony/finishes';
import { createGroundContact, type Footprint, footprintOf, scaled } from '../harmony/groundContact';
import type { ZonePalette } from '../harmony/zonePalettes';
import {
  type BatchedKit,
  createKitBatch,
  geometryBounds,
  isBatchCompatible,
  type KitEntry,
} from './kitBatch';
import { buildPropGeometry, castKit } from './propBuilders';
import { MOST_SCALE, scaleOf } from './propVariety';

export interface PropsPart {
  readonly meshes: (THREE.InstancedMesh | THREE.BatchedMesh)[];
  /** Dirt and shadow where props and lamp posts meet the floor. */
  readonly contact: THREE.Mesh | null;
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
   * focus. Cheap enough for every frame; GPU buffers upload only when the visible set changes.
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

/** The red barrel explodes, so it stays red in every Zone. */
export const roleOf = (kind: PropKind): HarmonyRole => (kind === 'barrel_red' ? 'explosive' : 'furniture');

/** Metres added to a prop's bounding radius, so nothing pops at the screen edge. */
const CULL_MARGIN = 0.5;
/** Extra frustum margin so off-screen props whose ~1.7m key-light shadows enter view stay drawn. */
const SHADOW_CAST_MARGIN = 1.8;
/**
 * Cap the unconditional focus-circle retention radius so widening the key-light shadow box
 * (36m halfSize -> 56m reach) does not pull hundreds of off-screen props behind the camera.
 * Props beyond this radius are still kept whenever they (or their shadow) intersect the frustum.
 */
const MAX_FOCUS_SHADOW_RADIUS = 16;
const RUBBLE_OVERLAY_CAPACITY = 256;

function buildRubbleOverlayGeometry(): THREE.BufferGeometry {
  return castKit('detail_debris', 0);
}

/** One prop kind on InstancedMesh: its mesh and the level props it draws, in `level.props` order. */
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
  overrides: Partial<Record<PropKind, PropOverride | readonly PropOverride[]>> = {},
  compact = false,
  palette?: ZonePalette,
): PropsPart {
  const byKind = new Map<PropKind, number[]>();
  level.props.forEach((p, i) => {
    const list = byKind.get(p.kind) ?? [];
    list.push(i);
    byKind.set(p.kind, list);
  });
  const meshes: (THREE.InstancedMesh | THREE.BatchedMesh)[] = [];
  const batches: KindBatch[] = [];
  const batchOf: (KindBatch | undefined)[] = [];
  const alive = new Uint8Array(level.props.length).fill(1);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const size = new THREE.Vector3();
  const kinds = [...byKind.keys()].sort();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const footprints = new Map<string, Footprint | null>();

  // Partition kit prop kinds: shadow-casting non-overridden kinds collapse into ONE BatchedMesh.
  // Non-shadow-casting rubble and GLB overrides (per-kind materials) stay on InstancedMesh.
  const kitCandidates: KitEntry[] = [];
  const instancedEntries: {
    kind: PropKind;
    list: number[];
    geo: THREE.BufferGeometry;
    mat: THREE.Material;
    varied?: boolean;
  }[] = [];

  for (const kind of kinds) {
    const list = byKind.get(kind) ?? [];
    const models = [overrides[kind] ?? []].flat();
    if (models.length) {
      const varied = models.length > 1;
      models.forEach(({ geometry: geo, material: mat }, k) => {
        // Neighbours follow each other in the list, so they get different models.
        const own = list.filter((_, j) => j % models.length === k);
        const foot = footprintOf(geo);
        if (varied) for (const index of own) footprints.set(`${kind}#${index}`, scaled(foot, scaleOf(index)));
        else footprints.set(kind, foot);
        if (own.length) instancedEntries.push({ kind, list: own, geo, mat, varied });
      });
      continue;
    }
    const groups: [number[], number[]] = [[], []];
    // Rubble already varies continuously by yaw. Keep its non-shadow batch together.
    for (const [j, index] of list.entries())
      groups[((level.seed + level.depth + (kind === 'rubble' ? 0 : j)) & 1) as 0 | 1].push(index);
    for (const [variant, indices] of groups.entries()) {
      if (!indices.length) continue;
      const geo = buildPropGeometry(kind, variant, compact);
      ownedGeos.push(geo);
      if (palette) recolour(geo, palette, roleOf(kind));
      footprints.set(kind, footprintOf(geo));
      if (kind === 'rubble') {
        instancedEntries.push({ kind, list: indices, geo, mat: material });
        continue;
      }
      if (compact || !palette) {
        kitCandidates.push({ kind, list: indices, geo });
        continue;
      }
      const plain = buildPropGeometry(kind, variant, true);
      ownedGeos.push(plain);
      recolour(plain, palette, roleOf(kind));
      kitCandidates.push({ kind, list: indices, geo, plain });
    }
  }

  let batchedKit: BatchedKit | null = null;
  if (kitCandidates.length >= 2) {
    const refGeo = kitCandidates[0]?.geo;
    const compatible: typeof kitCandidates = [];
    for (const entry of kitCandidates) {
      if (refGeo && isBatchCompatible(refGeo, entry.geo)) {
        compatible.push(entry);
      } else {
        instancedEntries.push({ kind: entry.kind, list: entry.list, geo: entry.geo, mat: material });
      }
    }
    if (compatible.length >= 2) {
      batchedKit = createKitBatch(compatible, material, (index, into) => {
        const p = level.props[index] as Level['props'][number];
        q.setFromAxisAngle(up, p.yaw ?? (p.rot * Math.PI) / 2);
        into.compose(pos.set(p.x, 0, p.z), q, one);
      });
      meshes.push(batchedKit.mesh);
    } else {
      for (const entry of compatible) {
        instancedEntries.push({ kind: entry.kind, list: entry.list, geo: entry.geo, mat: material });
      }
    }
  } else {
    for (const entry of kitCandidates) {
      instancedEntries.push({ kind: entry.kind, list: entry.list, geo: entry.geo, mat: material });
    }
  }

  for (const { kind, list, geo, mat, varied } of instancedEntries) {
    const mesh = new THREE.InstancedMesh(geo, mat, instanceCapacity(list.length));
    mesh.count = list.length;
    mesh.name = `prop-${kind}`;
    mesh.castShadow = kind !== 'rubble';
    mesh.receiveShadow = true;
    const home = new Float32Array(list.length * 16);
    list.forEach((propIndex, slot) => {
      const p = level.props[propIndex];
      if (!p) return;
      q.setFromAxisAngle(up, p.yaw ?? (p.rot * Math.PI) / 2);
      pos.set(p.x, 0, p.z);
      m.compose(pos, q, size.setScalar(varied ? scaleOf(propIndex) : 1));
      m.toArray(home, slot * 16);
      mesh.setMatrixAt(slot, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    // Covers every instance of the level: stays valid whichever subset is drawn.
    mesh.computeBoundingSphere();
    const bounds = geometryBounds(geo);
    const batch: KindBatch = {
      mesh,
      props: list,
      home,
      shown: list.map((_, slot) => slot),
      centerY: bounds.centerY,
      radius: bounds.radius * (varied ? MOST_SCALE : 1),
    };
    for (const propIndex of list) batchOf[propIndex] = batch;
    batches.push(batch);
    meshes.push(mesh);
  }

  let drawn = level.props.length;

  const rubbleGeo = buildRubbleOverlayGeometry();
  if (palette) recolour(rubbleGeo, palette);
  ownedGeos.push(rubbleGeo);
  const rubbleOverlay = new THREE.InstancedMesh(rubbleGeo, material, RUBBLE_OVERLAY_CAPACITY);
  rubbleOverlay.name = 'prop-rubble-overlay';
  rubbleOverlay.castShadow = false;
  rubbleOverlay.receiveShadow = true;
  rubbleOverlay.frustumCulled = false;
  rubbleOverlay.count = 0;
  rubbleOverlay.visible = false;
  meshes.push(rubbleOverlay);
  for (const mesh of meshes) freezeStaticSubtree(mesh);
  let rubbleWriteCursor = 0;
  let rubbleCount = 0;

  const contact = palette ? createGroundContact(level, footprints, palette) : null;

  const stampRubble = (propIndex: number) => {
    contact?.hide(propIndex);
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
    const bSlot = batchedKit?.slotOf[index];
    if (bSlot !== undefined && batchedKit) {
      if (alive[index] === 0) return true;
      alive[index] = 0;
      if (batchedKit.shown[bSlot] === 1) {
        batchedKit.shown[bSlot] = 0;
        batchedKit.show(bSlot, false, 0);
        batchedKit.visibleCount--;
        batchedKit.mesh.visible = batchedKit.visibleCount > 0;
        drawn--;
      }
      stampRubble(index);
      return true;
    }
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
    contact: contact?.mesh ?? null,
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
      if (batchedKit) {
        const { mesh, propIndices, posX, posZ, centerY, radius, shown } = batchedKit;
        const eye = camera.matrixWorld.elements;
        let visibleCount = 0;
        for (let s = 0; s < propIndices.length; s++) {
          const propIndex = propIndices[s] ?? -1;
          let show = false;
          if (alive[propIndex] === 1) {
            const x = posX[s] ?? 0;
            const z = posZ[s] ?? 0;
            const r = radius[s] ?? 1;
            const reach = focusShadowRadius + r;
            const dx = x - focusX;
            const dz = z - focusZ;
            if (dx * dx + dz * dz <= reach * reach) {
              show = true;
            } else {
              sphere.radius = r + CULL_MARGIN + SHADOW_CAST_MARGIN;
              sphere.center.set(x, centerY[s] ?? 0, z);
              show = activeFrustum.intersectsSphere(sphere);
            }
          }
          if (show) visibleCount++;
          const nextShown = show ? 1 : 0;
          // A shown prop changes its detail as the camera moves.
          if (!show && shown[s] === nextShown) continue;
          shown[s] = nextShown;
          const away = Math.hypot((posX[s] ?? 0) - eye[12], eye[13], (posZ[s] ?? 0) - eye[14]);
          batchedKit.show(s, show, away);
        }
        const wasEmpty = batchedKit.visibleCount === 0;
        batchedKit.visibleCount = visibleCount;
        // Only toggle mesh.visible on empty <-> non-empty transitions so external callers hiding
        // level children (e.g. finaleMonolith visibility isolation) are not clobbered by cull().
        if (visibleCount === 0) mesh.visible = false;
        else if (wasEmpty) mesh.visible = true;
        total += visibleCount;
      }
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
      contact?.dispose();
      batchedKit?.dispose();
      for (const geo of ownedGeos) geo.dispose();
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
