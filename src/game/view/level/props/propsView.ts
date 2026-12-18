/**
 * Props view: every level prop as one InstancedMesh per kind, plus scanned clutter.
 *
 * Instance transform: position (x, 0, z), rotation `rot` quarter turns about y. A broken prop
 * (`propBreak` event, kind `${kind}#${index}`) is no longer drawn; nothing is spawned here
 * (debris belongs to the effects view).
 *
 * Distance culling: only instances within `radius` of the camera focus are written into the
 * instance buffer (`cull`, re-run when the focus moved PROPS_LOOK.cullStep). A kind with no
 * instance in range is hidden and costs no draw call.
 *
 * Model swap (the single place where scanned models replace code-built props): `useModel`
 * swaps one kind's geometry and material for a loaded scanned model, fitted to the
 * code-built footprint. Until then, or when the model fails to load or does not fit, the
 * code-built prop stays. `addClutter` adds one kind of decoration that has no game prop.
 */
import * as THREE from 'three/webgpu';
import type { PropTemplate } from '../../../../engine/assets/loader';
import type { Level, PropKind } from '../../../../sim/level/schema';
import { CLUTTER, PROPS_LOOK } from '../tuning';
import { buildPropGeometry } from './propBuilders';

export interface Placement {
  x: number;
  z: number;
  /** Yaw in radians. */
  yaw: number;
}

export interface PropsPart {
  /** Every mesh this part draws (changes when a model is swapped in; read after each call). */
  readonly meshes: readonly THREE.InstancedMesh[];
  /** Number of prop instances. */
  readonly count: number;
  /** Hides prop `index` (index into level.props). Returns false if unknown. */
  hide(index: number): boolean;
  /** Hides a prop by a propBreak kind string `${kind}#${index}`. */
  breakByTag(tag: string): boolean;
  /** Writes the instances near (fx, fz); cheap when the focus barely moved. */
  cull(fx: number, fz: number): void;
  /** Replaces the code-built geometry of `kind` by a scanned model. False if it does not fit. */
  useModel(kind: PropKind, model: PropTemplate): boolean;
  /** Adds scanned decoration (no game prop behind it). */
  addClutter(name: string, model: PropTemplate, at: readonly Placement[]): void;
  dispose(): void;
}

interface Batch {
  mesh: THREE.InstancedMesh;
  /** Unscaled transform per slot (16 floats each). */
  base: Float32Array;
  /** Model scale applied on top of `base`. */
  scale: number;
  xs: Float32Array;
  zs: Float32Array;
  hidden: Uint8Array;
  ownGeometry: boolean;
  ownMaterial: boolean;
  castShadow: boolean;
  /** Code-built stand-in drawn beyond the model radius once a scanned model is swapped in. */
  far: THREE.InstancedMesh | null;
  /** Decoration only: drawn within the model radius plus CLUTTER.extraRadius. */
  decor: boolean;
}

const tmpM = new THREE.Matrix4();
const tmpS = new THREE.Matrix4();

function makeBatch(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  at: readonly Placement[],
  castShadow: boolean,
): Batch {
  const n = at.length;
  const base = new Float32Array(n * 16);
  const xs = new Float32Array(n);
  const zs = new Float32Array(n);
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  at.forEach((p, i) => {
    q.setFromAxisAngle(up, p.yaw);
    pos.set(p.x, 0, p.z);
    tmpM.compose(pos, q, one).toArray(base, i * 16);
    xs[i] = p.x;
    zs[i] = p.z;
  });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, n));
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return {
    mesh,
    base,
    scale: 1,
    xs,
    zs,
    hidden: new Uint8Array(n),
    ownGeometry: true,
    ownMaterial: false,
    castShadow,
    far: null,
    decor: false,
  };
}

/** Bounding sphere over every slot (culling never shrinks it, so it stays valid). */
function fitSphere(b: Batch): void {
  const box = new THREE.Box3();
  const g = b.mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const local = g.boundingBox ?? new THREE.Box3();
  const tmp = new THREE.Box3();
  for (let i = 0; i < b.xs.length; i++) {
    tmpM.fromArray(b.base, i * 16);
    if (b.scale !== 1) tmpM.multiply(tmpS.makeScale(b.scale, b.scale, b.scale));
    tmp.copy(local).applyMatrix4(tmpM);
    box.union(tmp);
  }
  b.mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
}

export function createProps(
  level: Level,
  material: THREE.Material,
  parent: THREE.Object3D,
  radius: number,
  modelRadius = radius,
): PropsPart {
  const byKind = new Map<PropKind, number[]>();
  level.props.forEach((p, i) => {
    const list = byKind.get(p.kind) ?? [];
    list.push(i);
    byKind.set(p.kind, list);
  });
  const batches: Batch[] = [];
  const kindBatch = new Map<PropKind, Batch>();
  const slotBatch: (Batch | undefined)[] = [];
  const slotIndex: number[] = [];
  const meshes: THREE.InstancedMesh[] = [];
  const r2 = radius * radius;
  const m2 = modelRadius * modelRadius;
  const c2 = (modelRadius + CLUTTER.extraRadius) ** 2;
  let lastX = Number.NaN;
  let lastZ = Number.NaN;

  const put = (b: Batch, i: number, out: Float32Array, k: number, scale: number) => {
    if (scale === 1) out.set(b.base.subarray(i * 16, i * 16 + 16), k * 16);
    else {
      tmpM.fromArray(b.base, i * 16).multiply(tmpS.makeScale(scale, scale, scale));
      tmpM.toArray(out, k * 16);
    }
  };
  const write = (b: Batch, fx: number, fz: number) => {
    const out = b.mesh.instanceMatrix.array as Float32Array;
    const farOut = b.far ? (b.far.instanceMatrix.array as Float32Array) : null;
    let k = 0;
    let f = 0;
    for (let i = 0; i < b.xs.length; i++) {
      if (b.hidden[i]) continue;
      const dx = (b.xs[i] ?? 0) - fx;
      const dz = (b.zs[i] ?? 0) - fz;
      const d2 = dx * dx + dz * dz;
      if (d2 > (b.decor ? c2 : r2)) continue;
      if (farOut && d2 > m2) put(b, i, farOut, f++, 1);
      else put(b, i, out, k++, b.scale);
    }
    b.mesh.count = k;
    b.mesh.visible = k > 0;
    b.mesh.instanceMatrix.needsUpdate = true;
    if (b.far) {
      b.far.count = f;
      b.far.visible = f > 0;
      b.far.instanceMatrix.needsUpdate = true;
    }
  };
  const rewrite = (b: Batch) => {
    if (Number.isNaN(lastX)) {
      b.mesh.count = 0;
      b.mesh.visible = false;
      if (b.far) {
        b.far.count = 0;
        b.far.visible = false;
      }
    } else write(b, lastX, lastZ);
  };
  const addBatch = (b: Batch) => {
    fitSphere(b);
    batches.push(b);
    meshes.push(b.mesh);
    parent.add(b.mesh);
    rewrite(b);
  };

  const kinds = [...byKind.keys()].sort();
  for (const kind of kinds) {
    const list = byKind.get(kind) ?? [];
    const at = list.map((i) => {
      const p = level.props[i];
      return { x: p?.x ?? 0, z: p?.z ?? 0, yaw: ((p?.rot ?? 0) * Math.PI) / 2 };
    });
    const b = makeBatch(`prop-${kind}`, buildPropGeometry(kind), material, at, true);
    list.forEach((propIndex, slot) => {
      slotBatch[propIndex] = b;
      slotIndex[propIndex] = slot;
    });
    kindBatch.set(kind, b);
    addBatch(b);
  }

  const hide = (index: number) => {
    const b = slotBatch[index];
    const slot = slotIndex[index];
    if (!b || slot === undefined) return false;
    b.hidden[slot] = 1;
    rewrite(b);
    return true;
  };

  /** Tinted, wetter copy of a model's material (the loader's template stays untouched). */
  const wetMaterial = (model: PropTemplate) => {
    const m = model.material.clone() as THREE.MeshStandardNodeMaterial;
    m.color.setHex(PROPS_LOOK.modelTint);
    m.roughness = PROPS_LOOK.modelRoughness;
    return m;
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
    cull(fx, fz) {
      const dx = fx - lastX;
      const dz = fz - lastZ;
      if (dx * dx + dz * dz < PROPS_LOOK.cullStep * PROPS_LOOK.cullStep) return;
      lastX = fx;
      lastZ = fz;
      for (const b of batches) write(b, fx, fz);
    },
    useModel(kind, model) {
      const b = kindBatch.get(kind);
      if (!b || b.ownMaterial) return false;
      const g = b.mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const size = (g.boundingBox ?? new THREE.Box3()).getSize(new THREE.Vector3());
      const horiz = Math.max(model.size.x, model.size.z, 1e-3);
      let s = Math.max(size.x, size.z) / horiz;
      s = Math.min(s, (size.y * PROPS_LOOK.heightAllowance) / Math.max(model.size.y, 1e-3));
      if (s < PROPS_LOOK.minScale || s > PROPS_LOOK.maxScale) return false;
      const old = b.mesh;
      const mesh = new THREE.InstancedMesh(model.geometry, wetMaterial(model), Math.max(1, b.xs.length));
      mesh.name = `${old.name}-model`;
      mesh.castShadow = b.castShadow;
      mesh.receiveShadow = true;
      // The code-built mesh stays as the far stand-in (same material, same slots).
      b.far = old;
      b.mesh = mesh;
      b.scale = s;
      b.ownGeometry = false;
      b.ownMaterial = true;
      meshes.push(mesh);
      fitSphere(b);
      parent.add(mesh);
      rewrite(b);
      return true;
    },
    addClutter(name, model, at) {
      if (at.length === 0) return;
      const b = makeBatch(name, model.geometry, wetMaterial(model), at, CLUTTER.castShadow);
      b.ownGeometry = false;
      b.ownMaterial = true;
      b.decor = true;
      addBatch(b);
    },
    dispose() {
      for (const b of batches) {
        b.mesh.removeFromParent();
        if (b.ownGeometry) b.mesh.geometry.dispose();
        if (b.far) {
          b.far.removeFromParent();
          b.far.geometry.dispose();
          b.far.dispose();
        }
        if (b.ownMaterial) (b.mesh.material as THREE.Material).dispose();
        b.mesh.dispose();
      }
    },
  };
}
