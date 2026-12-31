import { brushedAlloy } from './alloy';
import { castModel } from './foundry';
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
export const PROVING_DUMMY_HIT_FLASH_COLOR = 0xb4c4d4;
/** Maximum horizontal distance (m) from camera focus within which proving dummies cast shadows. */
export const PROVING_DUMMY_SHADOW_RANGE_M = 20;
const PROVING_DUMMY_SHADOW_RANGE_SQ = PROVING_DUMMY_SHADOW_RANGE_M * PROVING_DUMMY_SHADOW_RANGE_M;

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
    armorHex: 0xffffff,
    armorRoughness: 0.34,
    armorMetalness: 0.1,
    ringHex: 0x18e0d0,
    ringBaseEmissive: 0.75,
    ringScaleMultiplier: 1.55,
  }),
  three_pack_cluster: Object.freeze({
    mode: 'three_pack_cluster',
    bodyScale: Object.freeze([0.9, 0.94, 0.9] as const),
    armorHex: 0xdce5f0,
    armorRoughness: 0.38,
    armorMetalness: 0.28,
    ringHex: 0xffb347,
    ringBaseEmissive: 0.78,
    ringScaleMultiplier: 1.45,
  }),
  armored_elite: Object.freeze({
    mode: 'armored_elite',
    bodyScale: Object.freeze([1.28, 1.24, 1.28] as const),
    armorHex: 0xc4ccd8,
    armorRoughness: 0.24,
    armorMetalness: 0.42,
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

// The foot pivots about the front edge of the bottom ring in proving.py.
const FOOT_RADIUS = 0.372;
const TIP = 0.24;
const TIP_LIFT = FOOT_RADIUS * Math.sin(TIP);
const TIP_ADVANCE = FOOT_RADIUS * (1 - Math.cos(TIP));

let sharedCache: SharedProvingDummyCache | null = null;

function trackGeo<T extends THREE.BufferGeometry>(set: Set<THREE.BufferGeometry>, name: string, geo: T): T {
  geo.name = name;
  set.add(geo);
  return geo;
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
  const build = (name: string) => trackGeo(uniqueGeometries, name, castModel(name));
  const geometries = {
    standardBody: build('proving_standard_body'),
    standardArmor: build('proving_standard_armor'),
    clusterBody: build('proving_cluster_body'),
    clusterArmor: build('proving_cluster_armor'),
    eliteBody: build('proving_elite_body'),
    eliteArmor: build('proving_elite_armor'),
    visor: build('proving_visor'),
    telegraphRings: build('proving_telegraph_rings'),
  };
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
  armorMat.vertexColors = true;
  brushedAlloy(armorMat);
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
        const rotX = target.defeated ? TIP : 0;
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
        slot.bodyGroup.position.set(
          0,
          target.defeated ? sz * TIP_LIFT : 0,
          target.defeated ? sz * TIP_ADVANCE : 0,
        );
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
