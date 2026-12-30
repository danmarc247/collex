/**
 * All shadow-casting kit props of a level in one `THREE.BatchedMesh`. Where the tier has detail, every prop
 * has a second, plainer body for far away (`propDetail.ts`) in the same batch.
 */
import * as THREE from 'three/webgpu';
import type { PropKind } from '../../../../sim/level';
import { PropDetail } from './propDetail';

/** One shape of one kind with the level props that have it. */
export interface KitEntry {
  readonly kind: PropKind;
  /** Indices into `level.props`. */
  readonly list: number[];
  readonly geo: THREE.BufferGeometry;
  /** The body for far away. */
  readonly plain?: THREE.BufferGeometry;
}

export interface BatchedKit {
  readonly mesh: THREE.BatchedMesh;
  /** Index into `level.props` per slot. */
  readonly propIndices: Int32Array;
  readonly posX: Float32Array;
  readonly posZ: Float32Array;
  readonly centerY: Float32Array;
  readonly radius: Float32Array;
  readonly shown: Uint8Array;
  readonly slotOf: (number | undefined)[];
  visibleCount: number;
  /** Shows the prop in `slot`, as detailed as it needs to be that many metres from the camera, or hides it. */
  show(slot: number, visible: boolean, distance: number): void;
  dispose(): void;
}

/** Checks that `geo` matches `ref` in index presence and vertex attribute layout for BatchedMesh. */
export function isBatchCompatible(ref: THREE.BufferGeometry, geo: THREE.BufferGeometry): boolean {
  if (Boolean(ref.getIndex()) !== Boolean(geo.getIndex())) return false;
  const refKeys = Object.keys(ref.attributes);
  const geoKeys = Object.keys(geo.attributes);
  if (refKeys.length !== geoKeys.length) return false;
  for (const name of refKeys) {
    const a = ref.getAttribute(name);
    const b = geo.getAttribute(name);
    if (!a || !b) return false;
    if (a.itemSize !== b.itemSize || a.normalized !== b.normalized) return false;
    if (a.array.constructor !== b.array.constructor) return false;
  }
  return true;
}

export function geometryBounds(geo: THREE.BufferGeometry): { centerY: number; radius: number } {
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  const sphere = geo.boundingSphere;
  return {
    centerY: sphere?.center.y ?? 0,
    // The sphere centre may sit off the pivot; its horizontal offset widens the radius.
    radius: (sphere?.radius ?? 1) + Math.hypot(sphere?.center.x ?? 0, sphere?.center.z ?? 0),
  };
}

/** `place` writes where prop `index` stands. All shapes must be batch compatible. */
export function createKitBatch(
  entries: readonly KitEntry[],
  material: THREE.Material,
  place: (index: number, into: THREE.Matrix4) => void,
): BatchedKit {
  let props = 0;
  let corners = 0;
  let indices = 0;
  for (const { list, geo, plain } of entries) {
    props += list.length;
    for (const g of plain ? [geo, plain] : [geo]) {
      corners += g.getAttribute('position')?.count ?? 0;
      indices += g.getIndex()?.count ?? 0;
    }
  }
  const detail = entries.every((e) => e.plain) ? new PropDetail(props, material) : null;
  const mesh = new THREE.BatchedMesh(
    detail ? props * 2 : props,
    corners,
    indices,
    detail?.material ?? material,
  );
  mesh.name = 'props-kit-batched';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.perObjectFrustumCulled = false;
  mesh.sortObjects = false;

  const propIndices = new Int32Array(props);
  const near = new Int32Array(props);
  const plain = new Int32Array(props);
  const [posX, posZ, centerY, radius] = [0, 1, 2, 3].map(() => new Float32Array(props)) as [
    Float32Array,
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  const slotOf: (number | undefined)[] = [];
  const m = new THREE.Matrix4();
  let slot = 0;
  for (const entry of entries) {
    const shape = mesh.addGeometry(entry.geo);
    const far = detail && entry.plain ? mesh.addGeometry(entry.plain) : shape;
    const bounds = geometryBounds(entry.geo);
    for (const index of entry.list) {
      place(index, m);
      near[slot] = mesh.addInstance(shape);
      mesh.setMatrixAt(near[slot] as number, m);
      plain[slot] = far;
      propIndices[slot] = index;
      posX[slot] = m.elements[12];
      posZ[slot] = m.elements[14];
      centerY[slot] = bounds.centerY;
      radius[slot] = bounds.radius;
      slotOf[index] = slot++;
    }
  }
  detail?.mount(mesh, near, plain);

  return {
    mesh,
    propIndices,
    posX,
    posZ,
    centerY,
    radius,
    shown: new Uint8Array(props).fill(1),
    slotOf,
    visibleCount: props,
    show(at, visible, distance) {
      if (detail) detail.show(at, visible, distance);
      else mesh.setVisibleAt(near[at] as number, visible);
    },
    dispose: () => detail?.dispose(),
  };
}
