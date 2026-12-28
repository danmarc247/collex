/**
 * Proving Bay Industrial Armored Dummy 3D View (`src/game/view/actors/provingDummies.ts`).
 *
 * Pre-allocates up to 3 industrial armored calibration dummy rigs backed by shared cached
 * merged `BufferGeometry` and `MeshStandardNodeMaterial` instances (`three/webgpu`,
 * `?forceWebGL=1` safe). Static parts per preset are merged into 1 primary shadow-casting body
 * mesh, 1 hit-flash armor mesh, 1 visor mesh, and 1 merged telegraph ring mesh (4 visible meshes,
 * 1 shadow caster distance-culled > 20 m from focus), with static children frozen via
 * `freezeStaticSubtree`. Zero per-frame allocations during `sync()`.
 */

import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import { freezeStaticSubtree } from '../../../engine/freezeStatic';
import { PROVING_BAY_CONSTANTS, type ProvingBaySnapshot, type ProvingMode } from '../../../sim/systems';

export const MAX_PROVING_DUMMIES = 3;
export const PROVING_DUMMY_HIT_FLASH_COLOR = 0xfff2cf;
/** Maximum horizontal distance (m) from camera focus within which proving dummies cast shadows. */
export const PROVING_DUMMY_SHADOW_RANGE_M = 20;
const PROVING_DUMMY_SHADOW_RANGE_SQ = PROVING_DUMMY_SHADOW_RANGE_M * PROVING_DUMMY_SHADOW_RANGE_M;

const FRAME_HEX = 0x161920;
const JOINT_HEX = 0x0d0f13;
const HAZARD_HEX = 0xd0861c;

export interface ProvingFocusLike {
  readonly x: number;
  readonly z: number;
}

export interface ProvingDummyPresetProfile {
  readonly mode: ProvingMode;
  readonly bodyScale: readonly [number, number, number];
  readonly armorHex: number;
  readonly armorRoughness: number;
  readonly armorMetalness: number;
  readonly ringHex: number;
  readonly ringBaseEmissive: number;
  readonly ringScaleMultiplier: number;
}

export const PROVING_DUMMY_PRESETS: Readonly<Record<ProvingMode, ProvingDummyPresetProfile>> = Object.freeze({
  single_standin: Object.freeze({
    mode: 'single_standin',
    bodyScale: Object.freeze([1.0, 1.0, 1.0] as const),
    armorHex: 0x4b5563,
    armorRoughness: 0.34,
    armorMetalness: 0.72,
    ringHex: 0x18e0d0,
    ringBaseEmissive: 0.75,
    ringScaleMultiplier: 1.55,
  }),
  three_pack_cluster: Object.freeze({
    mode: 'three_pack_cluster',
    bodyScale: Object.freeze([0.9, 0.94, 0.9] as const),
    armorHex: 0x353c48,
    armorRoughness: 0.38,
    armorMetalness: 0.68,
    ringHex: 0xffb347,
    ringBaseEmissive: 0.78,
    ringScaleMultiplier: 1.45,
  }),
  armored_elite: Object.freeze({
    mode: 'armored_elite',
    bodyScale: Object.freeze([1.28, 1.24, 1.28] as const),
    armorHex: 0xc4ccd8,
    armorRoughness: 0.24,
    armorMetalness: 0.84,
    ringHex: 0xff2442,
    ringBaseEmissive: 1.05,
    ringScaleMultiplier: 1.65,
  }),
});

export type ProvingSharedMaterialKey = 'chassis' | 'opticStandin' | 'opticCluster' | 'opticElite';

export interface SharedProvingDummyCache {
  readonly materials: Readonly<Record<ProvingSharedMaterialKey, THREE.MeshStandardNodeMaterial>>;
  readonly geometries: {
    readonly standardBody: THREE.BufferGeometry;
    readonly standardArmor: THREE.BufferGeometry;
    readonly clusterBody: THREE.BufferGeometry;
    readonly clusterArmor: THREE.BufferGeometry;
    readonly eliteBody: THREE.BufferGeometry;
    readonly eliteArmor: THREE.BufferGeometry;
    readonly visor: THREE.BufferGeometry;
    readonly telegraphRings: THREE.BufferGeometry;
  };
  readonly uniqueGeometries: ReadonlySet<THREE.BufferGeometry>;
}

export interface ProvingDummySlot {
  readonly index: number;
  readonly root: THREE.Group;
  readonly bodyGroup: THREE.Group;
  readonly standardPlates: THREE.Group;
  readonly clusterPlates: THREE.Group;
  readonly elitePlates: THREE.Group;
  readonly standardBody: THREE.Mesh;
  readonly clusterBody: THREE.Mesh;
  readonly eliteBody: THREE.Mesh;
  readonly telegraphGroup: THREE.Group;
  readonly telegraphRing: THREE.Mesh;
  readonly telegraphInnerRing: THREE.Mesh;
  readonly visor: THREE.Mesh;
  readonly armorMat: THREE.MeshStandardNodeMaterial;
  readonly telegraphMat: THREE.MeshStandardNodeMaterial;
}

export interface ProvingDummiesRig {
  readonly group: THREE.Group;
  readonly slots: readonly ProvingDummySlot[];
  sync(snapshot: ProvingBaySnapshot | null | undefined, focus?: ProvingFocusLike | null): void;
  visibleCount(): number;
  dispose(): void;
}

/** `[geo, x, y, z, rotZ?, colorHex?]` */
type Part = readonly [THREE.BufferGeometry, number, number, number, number?, number?];

let sharedCache: SharedProvingDummyCache | null = null;
const _pos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _one = new THREE.Vector3(1, 1, 1);
const _mat = new THREE.Matrix4();
const _col = new THREE.Color();

function trackGeo<T extends THREE.BufferGeometry>(set: Set<THREE.BufferGeometry>, name: string, geo: T): T {
  geo.name = name;
  set.add(geo);
  return geo;
}

/** Merges static primitive placements into a single non-indexed `BufferGeometry`. */
function mergeStaticParts(parts: readonly Part[], vertexColors: boolean): THREE.BufferGeometry {
  const baked: THREE.BufferGeometry[] = [];
  let total = 0;
  try {
    for (const [geo, x, y, z, rz = 0] of parts) {
      const src = geo.index ? geo.toNonIndexed() : geo.clone();
      _pos.set(x, y, z);
      _euler.set(0, 0, rz);
      _quat.setFromEuler(_euler);
      _mat.compose(_pos, _quat, _one);
      src.applyMatrix4(_mat);
      baked.push(src);
      total += src.attributes.position?.count ?? 0;
    }
    const positions = new Float32Array(total * 3);
    const normals = new Float32Array(total * 3);
    const uvs = new Float32Array(total * 2);
    const colors = vertexColors ? new Float32Array(total * 3) : null;
    let offset = 0;
    for (let i = 0; i < baked.length; i++) {
      const src = baked[i];
      const posAttr = src?.attributes.position;
      if (!src || !posAttr) continue;
      const count = posAttr.count;
      positions.set(posAttr.array as Float32Array, offset * 3);
      if (src.attributes.normal) normals.set(src.attributes.normal.array as Float32Array, offset * 3);
      if (src.attributes.uv) uvs.set(src.attributes.uv.array as Float32Array, offset * 2);
      if (colors) {
        _col.setHex(parts[i]?.[5] ?? 0xffffff);
        for (let v = 0; v < count; v++) {
          const o = (offset + v) * 3;
          colors[o] = _col.r;
          colors[o + 1] = _col.g;
          colors[o + 2] = _col.b;
        }
      }
      offset += count;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    if (colors) merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  } finally {
    for (const g of baked) g.dispose();
  }
}

function createSharedMaterials(): Readonly<Record<ProvingSharedMaterialKey, THREE.MeshStandardNodeMaterial>> {
  const mat = (
    key: ProvingSharedMaterialKey,
    params: ConstructorParameters<typeof THREE.MeshStandardNodeMaterial>[0],
  ): THREE.MeshStandardNodeMaterial => {
    const m = new THREE.MeshStandardNodeMaterial(params);
    m.name = `proving_dummy_mat_${key}`;
    return m;
  };
  const optic = (key: ProvingSharedMaterialKey, emissive: number, intensity: number, roughness: number) =>
    mat(key, { color: 0x07090d, emissive, emissiveIntensity: intensity, roughness, metalness: 0.15 });
  return {
    chassis: mat('chassis', { color: 0xffffff, vertexColors: true, roughness: 0.56, metalness: 0.52 }),
    opticStandin: optic('opticStandin', 0x18e0d0, 1.45, 0.15),
    opticCluster: optic('opticCluster', 0xffb347, 1.5, 0.15),
    opticElite: optic('opticElite', 0xff2442, 1.85, 0.14),
  };
}

/**
 * Returns the lazily created shared merged geometry and `MeshStandardNodeMaterial` cache
 * used across all Proving Bay industrial armored dummy rigs.
 */
export function getSharedProvingDummyCache(): SharedProvingDummyCache {
  if (sharedCache) return sharedCache;

  const uniqueGeometries = new Set<THREE.BufferGeometry>();
  const materials = createSharedMaterials();
  const temps: THREE.BufferGeometry[] = [];
  const tmp = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };
  const bake = (name: string, parts: readonly Part[], vc = false) =>
    trackGeo(uniqueGeometries, name, mergeStaticParts(parts, vc));

  let geometries: SharedProvingDummyCache['geometries'];
  try {
    const leg = tmp(new THREE.CylinderGeometry(0.075, 0.06, 0.68, 8));
    const arm = tmp(new THREE.CylinderGeometry(0.062, 0.048, 0.52, 6));
    const stdShoulder = tmp(new THREE.BoxGeometry(0.15, 0.14, 0.22));
    const clusterFin = tmp(new THREE.BoxGeometry(0.11, 0.24, 0.28));
    const elitePauldron = tmp(new THREE.BoxGeometry(0.26, 0.24, 0.34));
    const eliteShield = tmp(new THREE.BoxGeometry(0.08, 0.44, 0.24));
    const baseBody: readonly Part[] = [
      [tmp(new THREE.CylinderGeometry(0.32, 0.38, 0.09, 12)), 0, 0.045, 0, 0, FRAME_HEX],
      [leg, -0.12, 0.42, 0, 0, JOINT_HEX],
      [leg, 0.12, 0.42, 0, 0, JOINT_HEX],
      [tmp(new THREE.BoxGeometry(0.34, 0.16, 0.22)), 0, 0.8, 0, 0, FRAME_HEX],
      [tmp(new THREE.CylinderGeometry(0.19, 0.15, 0.52, 8)), 0, 1.12, 0, 0, FRAME_HEX],
      [tmp(new THREE.BoxGeometry(0.28, 0.34, 0.14)), 0, 1.18, -0.15, 0, HAZARD_HEX],
      [arm, -0.29, 1.1, 0, 0.08, JOINT_HEX],
      [arm, 0.29, 1.1, 0, -0.08, JOINT_HEX],
    ];
    const baseArmor: readonly Part[] = [
      [tmp(new THREE.BoxGeometry(0.42, 0.34, 0.26)), 0, 1.18, 0.03],
      [tmp(new THREE.OctahedronGeometry(0.165, 1)), 0, 1.59, 0],
    ];
    const stdCollar = tmp(new THREE.CylinderGeometry(0.19, 0.22, 0.08, 8));
    const clusterMast = tmp(new THREE.CylinderGeometry(0.015, 0.02, 0.28, 6));
    const eliteCrest = tmp(new THREE.ConeGeometry(0.11, 0.34, 4));
    const ringOuter = tmp(new THREE.RingGeometry(0.84, 1.0, 32).rotateX(-Math.PI / 2));
    const ringInner = tmp(new THREE.RingGeometry(0.56, 0.63, 24).rotateX(-Math.PI / 2));
    const bodyWith = (name: string, extra: Part) => bake(name, [...baseBody, extra], true);
    const armorWith = (name: string, extras: readonly Part[]) => bake(name, [...baseArmor, ...extras]);

    geometries = {
      standardBody: bodyWith('proving_standard_body', [stdCollar, 0, 1.4, 0, 0, HAZARD_HEX]),
      standardArmor: armorWith('proving_standard_armor', [
        [stdShoulder, -0.29, 1.36, 0],
        [stdShoulder, 0.29, 1.36, 0],
      ]),
      clusterBody: bodyWith('proving_cluster_body', [clusterMast, 0.1, 1.72, -0.14, 0, HAZARD_HEX]),
      clusterArmor: armorWith('proving_cluster_armor', [
        [clusterFin, -0.28, 1.34, -0.03, 0.28],
        [clusterFin, 0.28, 1.34, -0.03, -0.28],
      ]),
      eliteBody: bodyWith('proving_elite_body', [eliteCrest, 0, 1.82, 0, 0, HAZARD_HEX]),
      eliteArmor: armorWith('proving_elite_armor', [
        [elitePauldron, -0.36, 1.39, 0, 0.16],
        [elitePauldron, 0.36, 1.39, 0, -0.16],
        [tmp(new THREE.BoxGeometry(0.52, 0.38, 0.14)), 0, 1.2, 0.12],
        [eliteShield, -0.37, 1.06, 0.08],
        [eliteShield, 0.37, 1.06, 0.08],
      ]),
      visor: trackGeo(uniqueGeometries, 'proving_visor', new THREE.BoxGeometry(0.22, 0.045, 0.09)),
      telegraphRings: bake('proving_telegraph_rings', [
        [ringOuter, 0, 0.02, 0],
        [ringInner, 0, 0.022, 0],
      ]),
    };
  } finally {
    for (const geo of temps) geo.dispose();
  }

  sharedCache = { materials, geometries, uniqueGeometries };
  return sharedCache;
}

/** Disposes and clears the shared Proving Bay dummy geometry and material cache. */
export function disposeSharedProvingDummyCache(): void {
  if (!sharedCache) return;
  for (const geo of sharedCache.uniqueGeometries) geo.dispose();
  for (const mat of Object.values(sharedCache.materials)) mat.dispose();
  sharedCache = null;
}

function makeMesh(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  posY = 0,
  posZ = 0,
  castShadow = false,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(0, posY, posZ);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  return mesh;
}

function createDummySlot(index: number, cache: SharedProvingDummyCache): ProvingDummySlot {
  const { geometries: geos, materials: mats } = cache;
  const standin = PROVING_DUMMY_PRESETS.single_standin;

  const armorMat = new THREE.MeshStandardNodeMaterial({
    color: standin.armorHex,
    roughness: standin.armorRoughness,
    metalness: standin.armorMetalness,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  armorMat.name = `proving_dummy_slot_${index}_armor`;

  const telegraphMat = new THREE.MeshStandardNodeMaterial({
    color: standin.ringHex,
    emissive: standin.ringHex,
    emissiveIntensity: standin.ringBaseEmissive,
    roughness: 0.3,
    metalness: 0.2,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  telegraphMat.name = `proving_dummy_slot_${index}_telegraph`;

  const makeGroup = (name: string, dynamic = false, visible = true) => {
    const g = new THREE.Group();
    g.name = name;
    g.visible = visible;
    if (dynamic) g.userData.dynamicMatrix = true;
    return g;
  };
  const root = makeGroup(`proving_dummy_slot_${index}`, true, false);
  const bodyGroup = makeGroup(`proving_dummy_body_${index}`, true);
  const makePlates = (
    label: string,
    bodyG: THREE.BufferGeometry,
    armorG: THREE.BufferGeometry,
    vis: boolean,
  ) => {
    const group = makeGroup(`proving_dummy_plates_${label}_${index}`, false, vis);
    const body = makeMesh(`dummy_${index}_${label}_body`, bodyG, mats.chassis, 0, 0, true);
    group.add(body, makeMesh(`dummy_${index}_${label}_armor`, armorG, armorMat));
    return { group, body };
  };

  const visor = makeMesh(`dummy_${index}_visor`, geos.visor, mats.opticStandin, 1.59, 0.13);
  const std = makePlates('standard', geos.standardBody, geos.standardArmor, true);
  const cluster = makePlates('cluster', geos.clusterBody, geos.clusterArmor, false);
  const elite = makePlates('elite', geos.eliteBody, geos.eliteArmor, false);
  bodyGroup.add(visor, std.group, cluster.group, elite.group);

  const telegraphGroup = makeGroup(`proving_dummy_telegraph_${index}`, true);
  const telegraphRing = makeMesh(`dummy_${index}_telegraph_ring`, geos.telegraphRings, telegraphMat);
  telegraphGroup.add(telegraphRing);

  root.add(bodyGroup, telegraphGroup);

  return {
    index,
    root,
    bodyGroup,
    standardPlates: std.group,
    clusterPlates: cluster.group,
    elitePlates: elite.group,
    standardBody: std.body,
    clusterBody: cluster.body,
    eliteBody: elite.body,
    telegraphGroup,
    telegraphRing,
    telegraphInnerRing: telegraphRing,
    visor,
    armorMat,
    telegraphMat,
  };
}

function opticKeyForMode(mode: ProvingMode): ProvingSharedMaterialKey {
  if (mode === 'three_pack_cluster') return 'opticCluster';
  if (mode === 'armored_elite') return 'opticElite';
  return 'opticStandin';
}

/** Propagates updated dynamic parent matrices into frozen child subtrees (zero allocations). */
function propagateWorldMatrices(node: THREE.Object3D, parentWorld: THREE.Matrix4 | null): void {
  if (node.matrixAutoUpdate) node.updateMatrix();
  if (parentWorld) node.matrixWorld.multiplyMatrices(parentWorld, node.matrix);
  else node.matrixWorld.copy(node.matrix);
  node.matrixWorldNeedsUpdate = false;
  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (child) propagateWorldMatrices(child, node.matrixWorld);
  }
}

function setSlotShadow(slot: ProvingDummySlot, castShadow: boolean): void {
  slot.standardBody.castShadow = castShadow;
  slot.clusterBody.castShadow = castShadow;
  slot.eliteBody.castShadow = castShadow;
}

function hideSlot(slot: ProvingDummySlot): void {
  slot.root.visible = false;
  setSlotShadow(slot, false);
  slot.armorMat.emissive.setHex(0x000000);
  slot.armorMat.emissiveIntensity = 0;
}

/**
 * Creates a pre-allocated 3-slot Proving Bay industrial armored dummy rig.
 * Call `sync(snapshot, focus)` each frame to project read-only `ProvingBaySnapshot` state
 * with zero per-frame allocations.
 */
export function createProvingDummiesRig(parent?: THREE.Object3D): ProvingDummiesRig {
  const cache = getSharedProvingDummyCache();
  const group = new THREE.Group();
  group.name = 'proving_bay_dummies';
  if (parent) parent.add(group);

  const slots = [0, 1, 2].map((i) => createDummySlot(i, cache));
  const syncedParents: (THREE.Object3D | null | undefined)[] = [undefined, undefined, undefined];
  for (const slot of slots) group.add(slot.root);
  freezeStaticSubtree(group);

  let currentVisible = 0;
  let disposed = false;

  return {
    group,
    slots,
    sync(snapshot, focus) {
      if (disposed) return;
      if (!snapshot || !Array.isArray(snapshot.targets)) {
        for (const slot of slots) hideSlot(slot);
        currentVisible = 0;
        return;
      }

      const hasFocus = Boolean(focus && Number.isFinite(focus.x) && Number.isFinite(focus.z));
      const focusX = hasFocus ? (focus as ProvingFocusLike).x : 0;
      const focusZ = hasFocus ? (focus as ProvingFocusLike).z : 0;
      const maxTargets = Math.min(MAX_PROVING_DUMMIES, snapshot.targets.length);
      let visible = 0;

      for (let i = 0; i < MAX_PROVING_DUMMIES; i++) {
        const slot = slots[i];
        if (!slot) continue;
        const target = i < maxTargets ? snapshot.targets[i] : undefined;
        if (!target) {
          hideSlot(slot);
          continue;
        }

        const mode: ProvingMode = target.mode ?? (target.elite ? 'armored_elite' : snapshot.mode);
        const preset = PROVING_DUMMY_PRESETS[mode];
        const [sx, sy, sz] = preset.bodyScale;
        const rotX = target.defeated ? 0.24 : 0;
        const ring = Math.max(0.35, target.radius) * preset.ringScaleMultiplier;
        const groupParent = group.parent;
        const dirty =
          syncedParents[i] !== groupParent ||
          slot.root.position.x !== target.x ||
          slot.root.position.z !== target.z ||
          slot.bodyGroup.scale.x !== sx ||
          slot.bodyGroup.rotation.x !== rotX ||
          slot.telegraphGroup.scale.x !== ring;

        slot.root.visible = true;
        slot.root.position.set(target.x, 0, target.z);
        slot.root.userData.targetId = target.id;
        slot.root.userData.mode = mode;
        slot.root.userData.elite = target.elite;

        slot.bodyGroup.scale.set(sx, sy, sz);
        slot.bodyGroup.rotation.set(rotX, 0, 0);
        slot.bodyGroup.position.set(0, target.defeated ? -0.06 : 0, 0);
        slot.standardPlates.visible = mode === 'single_standin';
        slot.clusterPlates.visible = mode === 'three_pack_cluster';
        slot.elitePlates.visible = mode === 'armored_elite';

        const dx = hasFocus ? target.x - focusX : 0;
        const dz = hasFocus ? target.z - focusZ : 0;
        setSlotShadow(slot, !hasFocus || dx * dx + dz * dz <= PROVING_DUMMY_SHADOW_RANGE_SQ);

        slot.visor.material = cache.materials[opticKeyForMode(mode)];
        slot.armorMat.color.setHex(preset.armorHex);
        slot.armorMat.roughness = preset.armorRoughness;
        slot.armorMat.metalness = preset.armorMetalness;

        const hitActive = target.hitFlashSteps > 0;
        const hitSteps = PROVING_BAY_CONSTANTS.hitFlashSteps;
        const flashRatio = hitActive
          ? Math.min(1, Math.max(1 / hitSteps, target.hitFlashSteps / hitSteps))
          : 0;
        slot.armorMat.emissive.setHex(hitActive ? PROVING_DUMMY_HIT_FLASH_COLOR : 0x000000);
        slot.armorMat.emissiveIntensity = hitActive ? 0.75 + 1.85 * flashRatio : 0;

        slot.telegraphGroup.scale.set(ring, 1, ring);
        slot.telegraphMat.color.setHex(preset.ringHex);
        slot.telegraphMat.emissive.setHex(hitActive ? PROVING_DUMMY_HIT_FLASH_COLOR : preset.ringHex);
        const baseRingEmissive = target.defeated ? 0.2 : preset.ringBaseEmissive;
        slot.telegraphMat.emissiveIntensity = hitActive
          ? baseRingEmissive + 1.15 * flashRatio
          : baseRingEmissive;
        slot.telegraphMat.opacity = target.defeated ? 0.35 : 0.82;

        if (dirty) {
          if (groupParent) {
            groupParent.updateWorldMatrix(true, false);
            group.matrixWorld.multiplyMatrices(groupParent.matrixWorld, group.matrix);
          } else group.matrixWorld.copy(group.matrix);
          propagateWorldMatrices(slot.root, group.matrixWorld);
          syncedParents[i] = groupParent;
        }
        visible += 1;
      }
      currentVisible = visible;
    },
    visibleCount() {
      return currentVisible;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      currentVisible = 0;
      for (const slot of slots) {
        slot.root.visible = false;
        slot.armorMat.dispose();
        slot.telegraphMat.dispose();
      }
      dropDrawn(group);
      group.clear();
    },
  };
}
