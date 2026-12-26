/**
 * GPU Vertex Animation Textures (VAT) for heavy enemy crowds on Three.js r188 WebGPU + TSL.
 *
 * Bakes sampled skinned-mesh vertex displacements (delta from bind pose) for core locomotion and
 * combat clips into a `DataTexture` (`RGBAFormat`, `FloatType` or `HalfFloatType`, `NearestFilter`
 * for universal WebGPU + WebGL 2 compatibility). At runtime, a single `InstancedMesh` interpolates
 * vertex positions entirely on the GPU via `positionLocal` + `texture(vatData.texture, vatUv)` +
 * per-instance `instancedBufferAttribute` (`aVatFrame` = `[frameA, frameB, blend, scale]`),
 * eliminating per-frame CPU `AnimationMixer`, `Skeleton`, and bone-hierarchy updates.
 */
import {
  attribute,
  float,
  floor,
  instancedBufferAttribute,
  mix,
  positionLocal,
  texture,
  vec2,
  vertexIndex,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import {
  type BakeVatOptions,
  bakeVertexAnimationTexture,
  DEFAULT_VAT_CLIPS,
  type VatAnimationData,
  type VatClipRange,
} from './vatBaker';

export {
  type BakeVatOptions,
  bakeVertexAnimationTexture,
  DEFAULT_VAT_CLIPS,
  type VatAnimationData,
  type VatClipRange,
};

export interface VatCrowdBatchOptions extends BakeVatOptions {
  /** Optional pre-baked VAT data shared across batches (not disposed by this batch). */
  readonly vatData?: VatAnimationData;
  /** Optional base material whose PBR surface properties are copied to the VAT node material. */
  readonly baseMaterial?: THREE.Material | null;
  /** Optional name assigned to the underlying `InstancedMesh`. */
  readonly name?: string;
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
}

export interface VatCrowdBatch {
  readonly mesh: THREE.InstancedMesh;
  readonly vatData: VatAnimationData;
  readonly frameAttribute: THREE.InstancedBufferAttribute;
  readonly capacity: number;
  readonly count: number;
  begin(): void;
  push(
    matrix: THREE.Matrix4,
    clipName: string,
    timeSeconds: number,
    color?: THREE.Color | null,
    scale?: number,
  ): boolean;
  setInstanceFrame(index: number, frameA: number, frameB: number, blend: number, scale?: number): void;
  end(): void;
  dispose(): void;
}

const DEFAULT_COLOR = new THREE.Color(0xffffff);
const _invLean = new THREE.Matrix4();

function isDescendantOf(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Lightweight per-actor joint pose cache for `JointedBatch` / `SciFiChassis` crowds.
 *
 * When an enemy's `AnimationMixer` runs, `capture()` records each unique chassis bone (and
 * optional hand-mounted weapon) transform relative to `rig.lean` (~14–16 `Matrix4`s, ~1 KB/actor).
 * On LOD-skipped frames where only `rig.root` (position/yaw/scale) or `rig.lean` (flinch/tilt)
 * moved, `apply()` updates only the cached joint `matrixWorld`s directly — skipping
 * `root.updateMatrixWorld(true)` over all 40+ skeleton bones.
 */
export interface JointPoseCache {
  /** Number of cached lean-relative joint/weapon nodes. */
  readonly size: number;
  /** Whether a valid pose snapshot is ready for fast replay. */
  readonly valid: boolean;
  /** True when the tracked `weapon` is attached outside `lean` (e.g. directly under `root`). */
  readonly externalWeapon: boolean;
  /** Captures lean-relative transforms for all unique `parts` nodes (+ optional `weapon`). */
  capture(
    lean: THREE.Object3D,
    parts: readonly { readonly node: THREE.Object3D }[],
    weapon: THREE.Object3D | null,
  ): boolean;
  /** Replays cached joint transforms onto `node.matrixWorld` for a new `lean.matrixWorld`. */
  apply(leanWorld: THREE.Matrix4): boolean;
  /** Marks the cached pose invalid so the next frame captures fresh bone transforms. */
  invalidate(): void;
}

export function createJointPoseCache(): JointPoseCache {
  const nodes: THREE.Object3D[] = [];
  const rel: THREE.Matrix4[] = [];
  let count = 0;
  let valid = false;
  let externalWeapon = false;
  let partsRef: readonly { readonly node: THREE.Object3D }[] | null = null;
  let weaponRef: THREE.Object3D | null = null;
  let leanRef: THREE.Object3D | null = null;

  return {
    get size() {
      return count;
    },
    get valid() {
      return valid;
    },
    get externalWeapon() {
      return externalWeapon;
    },
    capture(lean, parts, weapon) {
      if (Math.abs(lean.matrixWorld.determinant()) < 1e-12) {
        valid = false;
        return false;
      }
      if (parts !== partsRef || weapon !== weaponRef || lean !== leanRef) {
        count = 0;
        externalWeapon = false;
        for (let i = 0; i < parts.length; i++) {
          const node = parts[i]?.node;
          if (!node) continue;
          if (!isDescendantOf(node, lean)) {
            count = 0;
            valid = false;
            partsRef = null;
            weaponRef = null;
            leanRef = null;
            return false;
          }
          let seen = false;
          for (let j = 0; j < count; j++) {
            if (nodes[j] === node) {
              seen = true;
              break;
            }
          }
          if (seen) continue;
          nodes[count] = node;
          if (!rel[count]) rel[count] = new THREE.Matrix4();
          count++;
        }
        if (weapon) {
          if (isDescendantOf(weapon, lean)) {
            let seen = false;
            for (let j = 0; j < count; j++) {
              if (nodes[j] === weapon) {
                seen = true;
                break;
              }
            }
            if (!seen) {
              nodes[count] = weapon;
              if (!rel[count]) rel[count] = new THREE.Matrix4();
              count++;
            }
          } else {
            externalWeapon = true;
          }
        }
        nodes.length = count;
        partsRef = parts;
        weaponRef = weapon;
        leanRef = lean;
      }
      _invLean.copy(lean.matrixWorld).invert();
      for (let i = 0; i < count; i++) {
        (rel[i] as THREE.Matrix4).multiplyMatrices(_invLean, (nodes[i] as THREE.Object3D).matrixWorld);
      }
      valid = true;
      return true;
    },
    apply(leanWorld) {
      if (!valid) return false;
      for (let i = 0; i < count; i++) {
        (nodes[i] as THREE.Object3D).matrixWorld.multiplyMatrices(leanWorld, rel[i] as THREE.Matrix4);
      }
      return true;
    },
    invalidate() {
      valid = false;
    },
  };
}

/**
 * Resolves an actor's current clip name to the best matching baked `VatClipRange`, with semantic
 * fallbacks for death, hit, run, walk, and idle clips.
 */
export function resolveVatClipRange(vatData: VatAnimationData, clipName: string): VatClipRange | null {
  const ranges = vatData.clipRanges;
  if (clipName && ranges[clipName]) return ranges[clipName] as VatClipRange;

  const lower = clipName.toLowerCase();
  if (lower.includes('death')) {
    return ranges.Death_A ?? ranges.Death_B ?? firstRange(ranges);
  }
  if (lower.includes('hit') || lower.includes('block') || lower.includes('stagger')) {
    return ranges.Hit_A ?? ranges.Hit_B ?? firstRange(ranges);
  }
  if (lower.includes('run') || lower.includes('strafe')) {
    return ranges.Running_A ?? ranges.Walking_A ?? ranges.Walk ?? firstRange(ranges);
  }
  if (lower.includes('walk')) {
    return ranges.Walking_A ?? ranges.Walk ?? ranges.Running_A ?? firstRange(ranges);
  }
  return (
    ranges.Idle ?? ranges.Unarmed_Idle ?? ranges.Idle_Combat ?? ranges['2H_Melee_Idle'] ?? firstRange(ranges)
  );
}

function firstRange(ranges: Readonly<Record<string, VatClipRange>>): VatClipRange | null {
  for (const key in ranges) {
    const r = ranges[key];
    if (r) return r;
  }
  return null;
}

/**
 * Computes `(frameA, frameB, blend)` for a clip range at `timeSeconds`.
 */
export function sampleVatFrame(
  range: VatClipRange,
  timeSeconds: number,
): { frameA: number; frameB: number; blend: number } {
  if (range.frameCount <= 1 || range.duration <= 0) {
    return { frameA: range.startFrame, frameB: range.startFrame, blend: 0 };
  }
  const safeTime = Number.isFinite(timeSeconds) ? timeSeconds : 0;
  const norm = range.loop
    ? (((safeTime % range.duration) + range.duration) % range.duration) / range.duration
    : Math.min(1, Math.max(0, safeTime / range.duration));
  const exact = norm * (range.frameCount - 1);
  const localA = Math.floor(exact);
  const localB = range.loop ? (localA + 1) % range.frameCount : Math.min(range.frameCount - 1, localA + 1);
  return {
    frameA: range.startFrame + localA,
    frameB: range.startFrame + localB,
    blend: exact - localA,
  };
}

/**
 * Creates a `MeshStandardNodeMaterial` that displaces vertices on the GPU from `vatData.texture`
 * using TSL `positionLocal`, `texture(vatData.texture, vatUv)`, and per-instance `aVatFrame`
 * (`vec4(frameA, frameB, blend, scale)`). Compatible with both WebGPU and `?forceWebGL=1` WebGL 2.
 */
export function createVatCrowdMaterial(
  baseMaterial: THREE.Material | null | undefined,
  vatData: VatAnimationData,
  frameAttribute?: THREE.InstancedBufferAttribute,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'vat_crowd';

  // Inherit standard PBR properties from the source material when available.
  const src = baseMaterial as THREE.MeshStandardMaterial | null | undefined;
  if (src) {
    if (src.color) mat.color.copy(src.color);
    if (src.map) mat.map = src.map;
    if (typeof src.roughness === 'number') mat.roughness = src.roughness;
    if (typeof src.metalness === 'number') mat.metalness = src.metalness;
    if (src.emissive) mat.emissive.copy(src.emissive);
    if (typeof src.emissiveIntensity === 'number') mat.emissiveIntensity = src.emissiveIntensity;
    if (src.side !== undefined) mat.side = src.side;
    if (typeof src.alphaTest === 'number') mat.alphaTest = src.alphaTest;
    if (typeof src.transparent === 'boolean') mat.transparent = src.transparent;
    if (typeof src.opacity === 'number') mat.opacity = src.opacity;
  }

  const aVatFrame = frameAttribute
    ? instancedBufferAttribute<'vec4'>(frameAttribute, 'vec4')
    : attribute<'vec4'>('aVatFrame', 'vec4');

  const widthF = float(vatData.width);
  const heightF = float(vatData.height);
  const vIdx = float(vertexIndex);

  const [u, vA, vB] =
    vatData.rowsPerFrame <= 1
      ? [vIdx.add(0.5).div(widthF), aVatFrame.x.add(0.5).div(heightF), aVatFrame.y.add(0.5).div(heightF)]
      : (() => {
          const rowsF = float(vatData.rowsPerFrame);
          const rowOffset = floor(vIdx.div(widthF));
          const col = vIdx.sub(rowOffset.mul(widthF));
          return [
            col.add(0.5).div(widthF),
            aVatFrame.x.mul(rowsF).add(rowOffset).add(0.5).div(heightF),
            aVatFrame.y.mul(rowsF).add(rowOffset).add(0.5).div(heightF),
          ];
        })();

  const deltaA = texture(vatData.texture, vec2(u, vA)).xyz;
  const deltaB = texture(vatData.texture, vec2(u, vB)).xyz;
  const displaced = positionLocal.add(mix(deltaA, deltaB, aVatFrame.z)).mul(aVatFrame.w);

  mat.positionNode = displaced;
  mat.castShadowPositionNode = displaced;
  mat.userData.vatData = vatData;

  return mat;
}

/**
 * Creates a self-contained GPU VAT crowd batch managing an `InstancedMesh`, per-instance transform
 * matrices, optional per-instance tint colors, and the `aVatFrame` instanced buffer attribute.
 */
export function createVatCrowdBatch(
  skinnedMesh: THREE.SkinnedMesh,
  clips: readonly THREE.AnimationClip[],
  capacity: number,
  opts?: VatCrowdBatchOptions,
): VatCrowdBatch {
  const safeCapacity = Math.max(1, Math.floor(capacity));
  const ownsVatData = !opts?.vatData;
  const vatData = opts?.vatData ?? bakeVertexAnimationTexture(skinnedMesh, clips, opts);

  // Clone geometry and drop unused skinning attributes to save vertex fetch bandwidth.
  const geometry = skinnedMesh.geometry.clone();
  geometry.deleteAttribute('skinIndex');
  geometry.deleteAttribute('skinWeight');

  const frameArray = new Float32Array(safeCapacity * 4);
  for (let i = 0; i < safeCapacity; i++) {
    frameArray[i * 4 + 3] = 1;
  }
  const frameAttribute = new THREE.InstancedBufferAttribute(frameArray, 4);
  frameAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aVatFrame', frameAttribute);

  const sourceMat =
    opts?.baseMaterial !== undefined
      ? opts.baseMaterial
      : Array.isArray(skinnedMesh.material)
        ? skinnedMesh.material[0]
        : skinnedMesh.material;
  const material = createVatCrowdMaterial(sourceMat, vatData, frameAttribute);

  const mesh = new THREE.InstancedMesh(geometry, material, safeCapacity);
  mesh.name = opts?.name ?? 'vat_crowd_batch';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(safeCapacity * 3), 3);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = opts?.castShadow ?? false;
  mesh.receiveShadow = opts?.receiveShadow ?? false;
  mesh.count = 0;
  mesh.visible = false;

  let activeCount = 0;
  let disposed = false;

  function setInstanceFrame(index: number, frameA: number, frameB: number, blend: number, scale = 1): void {
    if (index < 0 || index >= safeCapacity) return;
    const o = index * 4;
    frameArray[o] = frameA;
    frameArray[o + 1] = frameB;
    frameArray[o + 2] = blend;
    frameArray[o + 3] = scale;
  }

  return {
    mesh,
    vatData,
    frameAttribute,
    capacity: safeCapacity,
    get count() {
      return activeCount;
    },
    begin() {
      activeCount = 0;
    },
    push(matrix, clipName, timeSeconds, color, scale = 1) {
      if (disposed || activeCount >= safeCapacity) return false;
      const range = resolveVatClipRange(vatData, clipName);
      if (!range) return false;

      const idx = activeCount++;
      mesh.setMatrixAt(idx, matrix);
      mesh.setColorAt(idx, color ?? DEFAULT_COLOR);

      // Compute frame indices inline without allocating a result object on the hot loop.
      let frameA = range.startFrame;
      let frameB = range.startFrame;
      let blend = 0;
      if (range.frameCount > 1 && range.duration > 0) {
        const safeTime = Number.isFinite(timeSeconds) ? timeSeconds : 0;
        const norm = range.loop
          ? (((safeTime % range.duration) + range.duration) % range.duration) / range.duration
          : Math.min(1, Math.max(0, safeTime / range.duration));
        const exact = norm * (range.frameCount - 1);
        const localA = Math.floor(exact);
        const localB = range.loop
          ? (localA + 1) % range.frameCount
          : Math.min(range.frameCount - 1, localA + 1);
        frameA = range.startFrame + localA;
        frameB = range.startFrame + localB;
        blend = exact - localA;
      }
      setInstanceFrame(idx, frameA, frameB, blend, scale);
      return true;
    },
    setInstanceFrame,
    end() {
      if (disposed) return;
      mesh.count = activeCount;
      mesh.visible = activeCount > 0;
      if (activeCount === 0) return;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, activeCount * 16);
      mesh.instanceMatrix.needsUpdate = true;
      frameAttribute.clearUpdateRanges();
      frameAttribute.addUpdateRange(0, activeCount * 4);
      frameAttribute.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, activeCount * 3);
        mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      activeCount = 0;
      mesh.count = 0;
      mesh.visible = false;
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      mesh.dispose();
      if (ownsVatData) vatData.dispose();
    },
  };
}
