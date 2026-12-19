/**
 * Proving Bay Industrial Armored Dummy 3D View (`src/game/view/actors/provingDummies.ts`).
 *
 * Pre-allocates up to 3 industrial armored calibration dummy rigs backed by shared cached
 * `BufferGeometry` and `MeshStandardNodeMaterial` instances (`three/webgpu`, `?forceWebGL=1` safe).
 *
 * Projects read-only `ProvingBaySnapshot` state into:
 *  - Active slot visibility (`1` for `single_standin`, `3` for `three_pack_cluster`, `1` for `armored_elite`)
 *  - Distinct preset silhouettes (body scale + preset-specific armor plate attachments)
 *  - Per-dummy hit-flash emissive pulse driven from `target.hitFlashSteps > 0`
 *  - Per-dummy floor telegraph base ring scaled to `target.radius`
 *
 * Zero per-frame mesh, geometry, or material allocations during `sync()`.
 */
import * as THREE from 'three/webgpu';
import {
  PROVING_BAY_CONSTANTS,
  type ProvingBaySnapshot,
  type ProvingMode,
} from '../../../sim/systems/provingBay';

export const MAX_PROVING_DUMMIES = 3;

export const PROVING_DUMMY_HIT_FLASH_COLOR = 0xfff2cf;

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

export type ProvingSharedMaterialKey =
  'frame' | 'joint' | 'hazard' | 'opticStandin' | 'opticCluster' | 'opticElite';

export interface SharedProvingDummyCache {
  readonly materials: Readonly<Record<ProvingSharedMaterialKey, THREE.MeshStandardNodeMaterial>>;
  readonly geometries: {
    readonly plinth: THREE.BufferGeometry;
    readonly leg: THREE.BufferGeometry;
    readonly pelvis: THREE.BufferGeometry;
    readonly torsoCore: THREE.BufferGeometry;
    readonly chestPlate: THREE.BufferGeometry;
    readonly backPack: THREE.BufferGeometry;
    readonly arm: THREE.BufferGeometry;
    readonly head: THREE.BufferGeometry;
    readonly visor: THREE.BufferGeometry;
    readonly telegraphRing: THREE.BufferGeometry;
    readonly telegraphInnerRing: THREE.BufferGeometry;
    readonly standardShoulder: THREE.BufferGeometry;
    readonly standardCollar: THREE.BufferGeometry;
    readonly clusterFin: THREE.BufferGeometry;
    readonly clusterMast: THREE.BufferGeometry;
    readonly elitePauldron: THREE.BufferGeometry;
    readonly eliteChestSlab: THREE.BufferGeometry;
    readonly eliteCrest: THREE.BufferGeometry;
    readonly eliteShieldPlate: THREE.BufferGeometry;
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
  sync(snapshot: ProvingBaySnapshot | null | undefined): void;
  visibleCount(): number;
  dispose(): void;
}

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

  return {
    frame: mat('frame', { color: 0x161920, roughness: 0.52, metalness: 0.68 }),
    joint: mat('joint', { color: 0x0d0f13, roughness: 0.78, metalness: 0.22 }),
    hazard: mat('hazard', { color: 0xd0861c, roughness: 0.38, metalness: 0.36 }),
    opticStandin: mat('opticStandin', {
      color: 0x07090d,
      emissive: 0x18e0d0,
      emissiveIntensity: 1.45,
      roughness: 0.15,
      metalness: 0.15,
    }),
    opticCluster: mat('opticCluster', {
      color: 0x07090d,
      emissive: 0xffb347,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.15,
    }),
    opticElite: mat('opticElite', {
      color: 0x07090d,
      emissive: 0xff2442,
      emissiveIntensity: 1.85,
      roughness: 0.14,
      metalness: 0.15,
    }),
  };
}

/**
 * Returns the lazily created shared geometry and `MeshStandardNodeMaterial` cache
 * used across all Proving Bay industrial armored dummy rigs.
 */
export function getSharedProvingDummyCache(): SharedProvingDummyCache {
  if (sharedCache) return sharedCache;

  const uniqueGeometries = new Set<THREE.BufferGeometry>();
  const materials = createSharedMaterials();

  const geometries: SharedProvingDummyCache['geometries'] = {
    plinth: trackGeo(uniqueGeometries, 'proving_plinth', new THREE.CylinderGeometry(0.32, 0.38, 0.09, 12)),
    leg: trackGeo(uniqueGeometries, 'proving_leg', new THREE.CylinderGeometry(0.075, 0.06, 0.68, 8)),
    pelvis: trackGeo(uniqueGeometries, 'proving_pelvis', new THREE.BoxGeometry(0.34, 0.16, 0.22)),
    torsoCore: trackGeo(
      uniqueGeometries,
      'proving_torso_core',
      new THREE.CylinderGeometry(0.19, 0.15, 0.52, 8),
    ),
    chestPlate: trackGeo(uniqueGeometries, 'proving_chest_plate', new THREE.BoxGeometry(0.42, 0.34, 0.26)),
    backPack: trackGeo(uniqueGeometries, 'proving_back_pack', new THREE.BoxGeometry(0.28, 0.34, 0.14)),
    arm: trackGeo(uniqueGeometries, 'proving_arm', new THREE.CylinderGeometry(0.062, 0.048, 0.52, 6)),
    head: trackGeo(uniqueGeometries, 'proving_head', new THREE.OctahedronGeometry(0.165, 1)),
    visor: trackGeo(uniqueGeometries, 'proving_visor', new THREE.BoxGeometry(0.22, 0.045, 0.09)),
    telegraphRing: trackGeo(
      uniqueGeometries,
      'proving_telegraph_ring',
      new THREE.RingGeometry(0.84, 1.0, 32),
    ),
    telegraphInnerRing: trackGeo(
      uniqueGeometries,
      'proving_telegraph_inner_ring',
      new THREE.RingGeometry(0.56, 0.63, 24),
    ),
    standardShoulder: trackGeo(
      uniqueGeometries,
      'proving_standard_shoulder',
      new THREE.BoxGeometry(0.15, 0.14, 0.22),
    ),
    standardCollar: trackGeo(
      uniqueGeometries,
      'proving_standard_collar',
      new THREE.CylinderGeometry(0.19, 0.22, 0.08, 8),
    ),
    clusterFin: trackGeo(uniqueGeometries, 'proving_cluster_fin', new THREE.BoxGeometry(0.11, 0.24, 0.28)),
    clusterMast: trackGeo(
      uniqueGeometries,
      'proving_cluster_mast',
      new THREE.CylinderGeometry(0.015, 0.02, 0.28, 6),
    ),
    elitePauldron: trackGeo(
      uniqueGeometries,
      'proving_elite_pauldron',
      new THREE.BoxGeometry(0.26, 0.24, 0.34),
    ),
    eliteChestSlab: trackGeo(
      uniqueGeometries,
      'proving_elite_chest_slab',
      new THREE.BoxGeometry(0.52, 0.38, 0.14),
    ),
    eliteCrest: trackGeo(uniqueGeometries, 'proving_elite_crest', new THREE.ConeGeometry(0.11, 0.34, 4)),
    eliteShieldPlate: trackGeo(
      uniqueGeometries,
      'proving_elite_shield_plate',
      new THREE.BoxGeometry(0.08, 0.44, 0.24),
    ),
  };

  sharedCache = {
    materials,
    geometries,
    uniqueGeometries,
  };
  return sharedCache;
}

/** Disposes and clears the shared Proving Bay dummy geometry and material cache. */
export function disposeSharedProvingDummyCache(): void {
  if (!sharedCache) return;
  for (const geo of sharedCache.uniqueGeometries) {
    geo.dispose();
  }
  for (const mat of Object.values(sharedCache.materials)) {
    mat.dispose();
  }
  sharedCache = null;
}

function makeMesh(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: readonly [number, number, number],
  rotation: readonly [number, number, number] = [0, 0, 0],
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  return mesh;
}

function createDummySlot(index: number, cache: SharedProvingDummyCache): ProvingDummySlot {
  const geos = cache.geometries;
  const mats = cache.materials;

  const armorMat = new THREE.MeshStandardNodeMaterial({
    color: PROVING_DUMMY_PRESETS.single_standin.armorHex,
    roughness: PROVING_DUMMY_PRESETS.single_standin.armorRoughness,
    metalness: PROVING_DUMMY_PRESETS.single_standin.armorMetalness,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  armorMat.name = `proving_dummy_slot_${index}_armor`;

  const telegraphMat = new THREE.MeshStandardNodeMaterial({
    color: PROVING_DUMMY_PRESETS.single_standin.ringHex,
    emissive: PROVING_DUMMY_PRESETS.single_standin.ringHex,
    emissiveIntensity: PROVING_DUMMY_PRESETS.single_standin.ringBaseEmissive,
    roughness: 0.3,
    metalness: 0.2,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  telegraphMat.name = `proving_dummy_slot_${index}_telegraph`;

  const root = new THREE.Group();
  root.name = `proving_dummy_slot_${index}`;
  root.visible = false;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = `proving_dummy_body_${index}`;

  const visor = makeMesh(
    `dummy_${index}_visor`,
    geos.visor,
    mats.opticStandin,
    [0, 1.59, 0.13],
    [0, 0, 0],
    false,
  );

  bodyGroup.add(
    makeMesh(`dummy_${index}_plinth`, geos.plinth, mats.frame, [0, 0.045, 0]),
    makeMesh(`dummy_${index}_leg_l`, geos.leg, mats.joint, [-0.12, 0.42, 0]),
    makeMesh(`dummy_${index}_leg_r`, geos.leg, mats.joint, [0.12, 0.42, 0]),
    makeMesh(`dummy_${index}_pelvis`, geos.pelvis, mats.frame, [0, 0.8, 0]),
    makeMesh(`dummy_${index}_torso_core`, geos.torsoCore, mats.frame, [0, 1.12, 0]),
    makeMesh(`dummy_${index}_chest_plate`, geos.chestPlate, armorMat, [0, 1.18, 0.03]),
    makeMesh(`dummy_${index}_back_pack`, geos.backPack, mats.hazard, [0, 1.18, -0.15]),
    makeMesh(`dummy_${index}_arm_l`, geos.arm, mats.joint, [-0.29, 1.1, 0], [0, 0, 0.08]),
    makeMesh(`dummy_${index}_arm_r`, geos.arm, mats.joint, [0.29, 1.1, 0], [0, 0, -0.08]),
    makeMesh(`dummy_${index}_head`, geos.head, armorMat, [0, 1.59, 0]),
    visor,
  );

  // Preset 1: single_standin attachments
  const standardPlates = new THREE.Group();
  standardPlates.name = `proving_dummy_plates_standard_${index}`;
  standardPlates.add(
    makeMesh(`dummy_${index}_std_shoulder_l`, geos.standardShoulder, armorMat, [-0.29, 1.36, 0]),
    makeMesh(`dummy_${index}_std_shoulder_r`, geos.standardShoulder, armorMat, [0.29, 1.36, 0]),
    makeMesh(`dummy_${index}_std_collar`, geos.standardCollar, mats.hazard, [0, 1.4, 0]),
  );

  // Preset 2: three_pack_cluster attachments
  const clusterPlates = new THREE.Group();
  clusterPlates.name = `proving_dummy_plates_cluster_${index}`;
  clusterPlates.visible = false;
  clusterPlates.add(
    makeMesh(`dummy_${index}_cluster_fin_l`, geos.clusterFin, armorMat, [-0.28, 1.34, -0.03], [0, 0, 0.28]),
    makeMesh(`dummy_${index}_cluster_fin_r`, geos.clusterFin, armorMat, [0.28, 1.34, -0.03], [0, 0, -0.28]),
    makeMesh(`dummy_${index}_cluster_mast`, geos.clusterMast, mats.hazard, [0.1, 1.72, -0.14]),
  );

  // Preset 3: armored_elite attachments
  const elitePlates = new THREE.Group();
  elitePlates.name = `proving_dummy_plates_elite_${index}`;
  elitePlates.visible = false;
  elitePlates.add(
    makeMesh(`dummy_${index}_elite_pauldron_l`, geos.elitePauldron, armorMat, [-0.36, 1.39, 0], [0, 0, 0.16]),
    makeMesh(`dummy_${index}_elite_pauldron_r`, geos.elitePauldron, armorMat, [0.36, 1.39, 0], [0, 0, -0.16]),
    makeMesh(`dummy_${index}_elite_chest_slab`, geos.eliteChestSlab, armorMat, [0, 1.2, 0.12]),
    makeMesh(`dummy_${index}_elite_crest`, geos.eliteCrest, mats.hazard, [0, 1.82, 0]),
    makeMesh(`dummy_${index}_elite_shield_l`, geos.eliteShieldPlate, armorMat, [-0.37, 1.06, 0.08]),
    makeMesh(`dummy_${index}_elite_shield_r`, geos.eliteShieldPlate, armorMat, [0.37, 1.06, 0.08]),
  );

  bodyGroup.add(standardPlates, clusterPlates, elitePlates);

  // Floor telegraph base ring (independent of body silhouette scale)
  const telegraphGroup = new THREE.Group();
  telegraphGroup.name = `proving_dummy_telegraph_${index}`;
  const telegraphRing = makeMesh(
    `dummy_${index}_telegraph_ring`,
    geos.telegraphRing,
    telegraphMat,
    [0, 0.02, 0],
    [-Math.PI / 2, 0, 0],
    false,
  );
  const telegraphInnerRing = makeMesh(
    `dummy_${index}_telegraph_inner_ring`,
    geos.telegraphInnerRing,
    telegraphMat,
    [0, 0.022, 0],
    [-Math.PI / 2, 0, 0],
    false,
  );
  telegraphGroup.add(telegraphRing, telegraphInnerRing);

  root.add(bodyGroup, telegraphGroup);

  return {
    index,
    root,
    bodyGroup,
    standardPlates,
    clusterPlates,
    elitePlates,
    telegraphGroup,
    telegraphRing,
    telegraphInnerRing,
    visor,
    armorMat,
    telegraphMat,
  };
}

function opticKeyForMode(mode: ProvingMode): ProvingSharedMaterialKey {
  switch (mode) {
    case 'single_standin':
      return 'opticStandin';
    case 'three_pack_cluster':
      return 'opticCluster';
    case 'armored_elite':
      return 'opticElite';
  }
}

/**
 * Creates a pre-allocated 3-slot Proving Bay industrial armored dummy rig.
 * Call `sync(snapshot)` each frame to project read-only `ProvingBaySnapshot` state
 * with zero per-frame allocations.
 */
export function createProvingDummiesRig(parent?: THREE.Object3D): ProvingDummiesRig {
  const cache = getSharedProvingDummyCache();

  const group = new THREE.Group();
  group.name = 'proving_bay_dummies';
  if (parent) {
    parent.add(group);
  }

  const slots: ProvingDummySlot[] = [
    createDummySlot(0, cache),
    createDummySlot(1, cache),
    createDummySlot(2, cache),
  ];

  for (const slot of slots) {
    group.add(slot.root);
  }

  let currentVisible = 0;
  let disposed = false;

  return {
    group,
    slots,
    sync(snapshot) {
      if (disposed) return;

      if (!snapshot || !Array.isArray(snapshot.targets)) {
        for (const slot of slots) {
          slot.root.visible = false;
          slot.armorMat.emissive.setHex(0x000000);
          slot.armorMat.emissiveIntensity = 0;
        }
        currentVisible = 0;
        return;
      }

      const maxTargets = Math.min(MAX_PROVING_DUMMIES, snapshot.targets.length);
      let visible = 0;

      for (let i = 0; i < MAX_PROVING_DUMMIES; i++) {
        const slot = slots[i];
        if (!slot) continue;

        const target = i < maxTargets ? snapshot.targets[i] : undefined;
        if (!target) {
          slot.root.visible = false;
          slot.armorMat.emissive.setHex(0x000000);
          slot.armorMat.emissiveIntensity = 0;
          continue;
        }

        const mode: ProvingMode = target.mode ?? (target.elite ? 'armored_elite' : snapshot.mode);
        const preset = PROVING_DUMMY_PRESETS[mode];

        slot.root.visible = true;
        slot.root.position.set(target.x, 0, target.z);
        slot.root.userData.targetId = target.id;
        slot.root.userData.mode = mode;
        slot.root.userData.elite = target.elite;

        slot.bodyGroup.scale.set(preset.bodyScale[0], preset.bodyScale[1], preset.bodyScale[2]);
        if (target.defeated) {
          slot.bodyGroup.rotation.set(0.24, 0, 0);
          slot.bodyGroup.position.set(0, -0.06, 0);
        } else {
          slot.bodyGroup.rotation.set(0, 0, 0);
          slot.bodyGroup.position.set(0, 0, 0);
        }

        slot.standardPlates.visible = mode === 'single_standin';
        slot.clusterPlates.visible = mode === 'three_pack_cluster';
        slot.elitePlates.visible = mode === 'armored_elite';

        slot.visor.material = cache.materials[opticKeyForMode(mode)];

        slot.armorMat.color.setHex(preset.armorHex);
        slot.armorMat.roughness = preset.armorRoughness;
        slot.armorMat.metalness = preset.armorMetalness;

        const hitActive = target.hitFlashSteps > 0;
        const flashRatio = hitActive
          ? Math.min(
              1,
              Math.max(
                1 / PROVING_BAY_CONSTANTS.hitFlashSteps,
                target.hitFlashSteps / PROVING_BAY_CONSTANTS.hitFlashSteps,
              ),
            )
          : 0;

        if (hitActive) {
          slot.armorMat.emissive.setHex(PROVING_DUMMY_HIT_FLASH_COLOR);
          slot.armorMat.emissiveIntensity = 0.75 + 1.85 * flashRatio;
        } else {
          slot.armorMat.emissive.setHex(0x000000);
          slot.armorMat.emissiveIntensity = 0;
        }

        const ringRadius = Math.max(0.35, target.radius) * preset.ringScaleMultiplier;
        slot.telegraphGroup.scale.set(ringRadius, 1, ringRadius);
        slot.telegraphMat.color.setHex(preset.ringHex);
        slot.telegraphMat.emissive.setHex(hitActive ? PROVING_DUMMY_HIT_FLASH_COLOR : preset.ringHex);
        const baseRingEmissive = target.defeated ? 0.2 : preset.ringBaseEmissive;
        slot.telegraphMat.emissiveIntensity = hitActive
          ? baseRingEmissive + 1.15 * flashRatio
          : baseRingEmissive;
        slot.telegraphMat.opacity = target.defeated ? 0.35 : 0.82;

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

      // Detach slots and root group without disposing shared cached geometries/materials.
      group.clear();
      group.removeFromParent();
    },
  };
}
