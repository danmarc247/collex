/**
 * Outpost-04 (`projection_sanctuary`) Living NPC & Debrief Beacon 3D View
 * (`src/game/view/actors/hubNpcView.ts`).
 *
 * Pre-allocates distinct hard sci-fi operator silhouettes for the Named Hub Triad
 * (`pell`, `solis`, `kroll`) and the 3 Ambient Outpost Crew (`sump_sweeper`,
 * `offshift_runner`, `crate_courier`), backed by shared cached `BufferGeometry` and
 * `MeshStandardNodeMaterial` instances (`three/webgpu` only, `?forceWebGL=1` safe).
 *
 * Projects read-only `HubRoutinesSnapshot` and `DebriefBeaconsSnapshot` state into:
 *  - Smooth position and shortest-arc facing orientation per NPC
 *  - Subtle state-driven locomotion / idle breathing motion
 *  - Diegetic pulsing overhead `!` beacon diamonds above `pell` / `solis` / `kroll`
 *    whenever `debriefsSnap` reports unread operator debrief dialogue
 *
 * Zero per-frame mesh, geometry, material, or scene-graph allocations during `sync()`.
 */
import * as THREE from 'three/webgpu';
import type { DebriefBeaconsSnapshot } from '../../../sim/npc/hubProgression';
import {
  HUB_ROUTINE_NPC_IDS,
  type HubNpcCategory,
  type HubRoutineNpcId,
  type HubRoutinesSnapshot,
  type HubTriadId,
} from '../../../sim/npc/hubRoutines';

export const HUB_NPC_IDS = HUB_ROUTINE_NPC_IDS;

export const BEACON_BASE_Y = 2.38;
export const BEACON_BOB_AMPLITUDE = 0.08;
export const BEACON_PULSE_SPEED = 3.2;
export const BEACON_EMISSIVE_BASE = 1.45;
export const BEACON_EMISSIVE_PULSE = 1.15;
export const BEACON_COLOR_HEX = 0xffc857;

const POS_SMOOTH_RATE = 18;
const YAW_SMOOTH_RATE = 16;
const TELEPORT_SNAP_DISTANCE = 4.0;

export interface HubNpcVisualProfile {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly bodyScale: readonly [number, number, number];
  readonly accentHex: number;
  readonly suitHex: number;
  readonly trimHex: number;
}

export const HUB_NPC_PROFILES: Readonly<Record<HubRoutineNpcId, HubNpcVisualProfile>> = Object.freeze({
  pell: Object.freeze({
    id: 'pell',
    category: 'triad',
    bodyScale: Object.freeze([1.06, 1.02, 1.06] as const),
    accentHex: 0xffb347,
    suitHex: 0x262a32,
    trimHex: 0x4b5362,
  }),
  solis: Object.freeze({
    id: 'solis',
    category: 'triad',
    bodyScale: Object.freeze([0.96, 1.04, 0.96] as const),
    accentHex: 0x18e0d0,
    suitHex: 0x3a404a,
    trimHex: 0x8f98a6,
  }),
  kroll: Object.freeze({
    id: 'kroll',
    category: 'triad',
    bodyScale: Object.freeze([0.98, 1.0, 0.98] as const),
    accentHex: 0x7a3cff,
    suitHex: 0x191b22,
    trimHex: 0x343846,
  }),
  sump_sweeper: Object.freeze({
    id: 'sump_sweeper',
    category: 'ambient',
    bodyScale: Object.freeze([0.98, 0.96, 0.98] as const),
    accentHex: 0x3a94a3,
    suitHex: 0x242930,
    trimHex: 0x3b424d,
  }),
  offshift_runner: Object.freeze({
    id: 'offshift_runner',
    category: 'ambient',
    bodyScale: Object.freeze([0.92, 0.98, 0.92] as const),
    accentHex: 0xc88f46,
    suitHex: 0x1d2026,
    trimHex: 0x404652,
  }),
  crate_courier: Object.freeze({
    id: 'crate_courier',
    category: 'ambient',
    bodyScale: Object.freeze([1.08, 1.0, 1.08] as const),
    accentHex: 0xd0861c,
    suitHex: 0x282b31,
    trimHex: 0x525761,
  }),
});

export type HubNpcSharedMaterialKey =
  | 'darkJoint'
  | 'bootSole'
  | 'pellSuit'
  | 'pellTrim'
  | 'pellAccent'
  | 'solisSuit'
  | 'solisCoat'
  | 'solisOptic'
  | 'krollSuit'
  | 'krollTrim'
  | 'krollOptic'
  | 'sweeperSuit'
  | 'sweeperTank'
  | 'sweeperAccent'
  | 'runnerSuit'
  | 'runnerTrim'
  | 'runnerOptic'
  | 'courierSuit'
  | 'courierBrace'
  | 'courierCrate'
  | 'courierHazard';

export interface SharedHubNpcCache {
  readonly materials: Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>>;
  readonly geometries: {
    readonly boot: THREE.BufferGeometry;
    readonly leg: THREE.BufferGeometry;
    readonly pelvis: THREE.BufferGeometry;
    readonly torso: THREE.BufferGeometry;
    readonly arm: THREE.BufferGeometry;
    readonly head: THREE.BufferGeometry;
    readonly visorWide: THREE.BufferGeometry;
    readonly visorSlit: THREE.BufferGeometry;
    readonly pellChestRig: THREE.BufferGeometry;
    readonly pellPauldron: THREE.BufferGeometry;
    readonly pellCargoPack: THREE.BufferGeometry;
    readonly hipCanister: THREE.BufferGeometry;
    readonly solisCoatFlap: THREE.BufferGeometry;
    readonly solisCollar: THREE.BufferGeometry;
    readonly solisMonocle: THREE.BufferGeometry;
    readonly solisPrismMast: THREE.BufferGeometry;
    readonly krollHood: THREE.BufferGeometry;
    readonly krollChestSlate: THREE.BufferGeometry;
    readonly krollAntenna: THREE.BufferGeometry;
    readonly sweeperTank: THREE.BufferGeometry;
    readonly sweeperShoulder: THREE.BufferGeometry;
    readonly sweeperPole: THREE.BufferGeometry;
    readonly sweeperHead: THREE.BufferGeometry;
    readonly runnerCollar: THREE.BufferGeometry;
    readonly runnerFin: THREE.BufferGeometry;
    readonly runnerKnee: THREE.BufferGeometry;
    readonly runnerSatchel: THREE.BufferGeometry;
    readonly courierSpine: THREE.BufferGeometry;
    readonly courierYoke: THREE.BufferGeometry;
    readonly courierCrate: THREE.BufferGeometry;
    readonly beaconStem: THREE.BufferGeometry;
    readonly beaconDot: THREE.BufferGeometry;
    readonly beaconHalo: THREE.BufferGeometry;
  };
  readonly uniqueGeometries: ReadonlySet<THREE.BufferGeometry>;
}

export interface HubNpcSlot {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly root: THREE.Group;
  readonly bodyGroup: THREE.Group;
  readonly equipmentGroup: THREE.Group;
  readonly beaconGroup: THREE.Group | null;
  readonly beaconDiamond: THREE.Mesh | null;
  readonly beaconDot: THREE.Mesh | null;
  readonly beaconMat: THREE.MeshStandardNodeMaterial | null;
}

interface HubNpcRuntimeSlot extends HubNpcSlot {
  initialized: boolean;
  currentX: number;
  currentZ: number;
  currentYaw: number;
  animPhase: number;
  beaconPhase: number;
  lastSeenGen: number;
}

export interface HubNpcView {
  readonly group: THREE.Group;
  readonly slots: readonly HubNpcSlot[];
  getSlot(id: HubRoutineNpcId): HubNpcSlot;
  sync(
    routinesSnap: HubRoutinesSnapshot | null | undefined,
    debriefsSnap?: DebriefBeaconsSnapshot | null | undefined,
    dtS?: number,
  ): void;
  visibleCount(): number;
  activeBeaconCount(): number;
  dispose(): void;
}

let sharedCache: SharedHubNpcCache | null = null;

function trackGeo<T extends THREE.BufferGeometry>(set: Set<THREE.BufferGeometry>, name: string, geo: T): T {
  geo.name = name;
  set.add(geo);
  return geo;
}

function createSharedMaterials(): Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>> {
  const mat = (
    key: HubNpcSharedMaterialKey,
    params: ConstructorParameters<typeof THREE.MeshStandardNodeMaterial>[0],
  ): THREE.MeshStandardNodeMaterial => {
    const m = new THREE.MeshStandardNodeMaterial(params);
    m.name = `hub_npc_mat_${key}`;
    return m;
  };

  return {
    darkJoint: mat('darkJoint', { color: 0x0e1116, roughness: 0.78, metalness: 0.22 }),
    bootSole: mat('bootSole', { color: 0x15181f, roughness: 0.72, metalness: 0.34 }),
    pellSuit: mat('pellSuit', { color: 0x262a32, roughness: 0.56, metalness: 0.28 }),
    pellTrim: mat('pellTrim', { color: 0x4b5362, roughness: 0.36, metalness: 0.66 }),
    pellAccent: mat('pellAccent', {
      color: 0x2b1d0d,
      emissive: 0xffb347,
      emissiveIntensity: 1.35,
      roughness: 0.24,
      metalness: 0.2,
    }),
    solisSuit: mat('solisSuit', { color: 0x2e343e, roughness: 0.48, metalness: 0.3 }),
    solisCoat: mat('solisCoat', { color: 0x8f98a6, roughness: 0.42, metalness: 0.22 }),
    solisOptic: mat('solisOptic', {
      color: 0x081a1c,
      emissive: 0x18e0d0,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.2,
    }),
    krollSuit: mat('krollSuit', { color: 0x191b22, roughness: 0.54, metalness: 0.26 }),
    krollTrim: mat('krollTrim', { color: 0x343846, roughness: 0.34, metalness: 0.62 }),
    krollOptic: mat('krollOptic', {
      color: 0x130b24,
      emissive: 0x7a3cff,
      emissiveIntensity: 1.7,
      roughness: 0.16,
      metalness: 0.18,
    }),
    sweeperSuit: mat('sweeperSuit', { color: 0x242930, roughness: 0.64, metalness: 0.18 }),
    sweeperTank: mat('sweeperTank', { color: 0x3b424d, roughness: 0.42, metalness: 0.58 }),
    sweeperAccent: mat('sweeperAccent', {
      color: 0x11252a,
      emissive: 0x3a94a3,
      emissiveIntensity: 0.95,
      roughness: 0.28,
      metalness: 0.2,
    }),
    runnerSuit: mat('runnerSuit', { color: 0x1d2026, roughness: 0.58, metalness: 0.16 }),
    runnerTrim: mat('runnerTrim', { color: 0x404652, roughness: 0.4, metalness: 0.45 }),
    runnerOptic: mat('runnerOptic', {
      color: 0x24180c,
      emissive: 0xc88f46,
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.15,
    }),
    courierSuit: mat('courierSuit', { color: 0x282b31, roughness: 0.6, metalness: 0.24 }),
    courierBrace: mat('courierBrace', { color: 0x525761, roughness: 0.34, metalness: 0.72 }),
    courierCrate: mat('courierCrate', { color: 0x363b42, roughness: 0.48, metalness: 0.54 }),
    courierHazard: mat('courierHazard', {
      color: 0xd0861c,
      emissive: 0xd0861c,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.32,
    }),
  };
}

/**
 * Returns the lazily initialized shared geometry and `MeshStandardNodeMaterial` cache
 * used across all Outpost-04 Living NPC rigs.
 */
export function getSharedHubNpcCache(): SharedHubNpcCache {
  if (sharedCache) return sharedCache;

  const uniqueGeometries = new Set<THREE.BufferGeometry>();
  const materials = createSharedMaterials();

  const geometries: SharedHubNpcCache['geometries'] = {
    boot: trackGeo(uniqueGeometries, 'hub_npc_boot', new THREE.BoxGeometry(0.12, 0.11, 0.22)),
    leg: trackGeo(uniqueGeometries, 'hub_npc_leg', new THREE.CylinderGeometry(0.068, 0.056, 0.64, 8)),
    pelvis: trackGeo(uniqueGeometries, 'hub_npc_pelvis', new THREE.BoxGeometry(0.3, 0.14, 0.2)),
    torso: trackGeo(uniqueGeometries, 'hub_npc_torso', new THREE.CylinderGeometry(0.175, 0.145, 0.52, 8)),
    arm: trackGeo(uniqueGeometries, 'hub_npc_arm', new THREE.CylinderGeometry(0.054, 0.044, 0.5, 6)),
    head: trackGeo(uniqueGeometries, 'hub_npc_head', new THREE.OctahedronGeometry(0.15, 1)),
    visorWide: trackGeo(uniqueGeometries, 'hub_npc_visor_wide', new THREE.BoxGeometry(0.22, 0.055, 0.09)),
    visorSlit: trackGeo(uniqueGeometries, 'hub_npc_visor_slit', new THREE.BoxGeometry(0.18, 0.036, 0.085)),

    // Pell (Quartermaster)
    pellChestRig: trackGeo(uniqueGeometries, 'hub_pell_chest_rig', new THREE.BoxGeometry(0.4, 0.32, 0.26)),
    pellPauldron: trackGeo(uniqueGeometries, 'hub_pell_pauldron', new THREE.BoxGeometry(0.19, 0.16, 0.24)),
    pellCargoPack: trackGeo(uniqueGeometries, 'hub_pell_cargo_pack', new THREE.BoxGeometry(0.32, 0.38, 0.18)),
    hipCanister: trackGeo(
      uniqueGeometries,
      'hub_pell_hip_canister',
      new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8),
    ),

    // Solis (Optics & Calibration)
    solisCoatFlap: trackGeo(uniqueGeometries, 'hub_solis_coat_flap', new THREE.BoxGeometry(0.32, 0.36, 0.06)),
    solisCollar: trackGeo(
      uniqueGeometries,
      'hub_solis_collar',
      new THREE.CylinderGeometry(0.18, 0.22, 0.1, 8),
    ),
    solisMonocle: trackGeo(
      uniqueGeometries,
      'hub_solis_monocle',
      new THREE.CylinderGeometry(0.042, 0.042, 0.08, 8),
    ),
    solisPrismMast: trackGeo(
      uniqueGeometries,
      'hub_solis_prism_mast',
      new THREE.CylinderGeometry(0.025, 0.032, 0.34, 6),
    ),

    // Kroll (Telemetry Archivist)
    krollHood: trackGeo(uniqueGeometries, 'hub_kroll_hood', new THREE.ConeGeometry(0.21, 0.3, 6)),
    krollChestSlate: trackGeo(
      uniqueGeometries,
      'hub_kroll_chest_slate',
      new THREE.BoxGeometry(0.26, 0.22, 0.08),
    ),
    krollAntenna: trackGeo(
      uniqueGeometries,
      'hub_kroll_antenna',
      new THREE.CylinderGeometry(0.012, 0.018, 0.44, 6),
    ),

    // Ambient: Sump-Deck Sweeper
    sweeperTank: trackGeo(
      uniqueGeometries,
      'hub_sweeper_tank',
      new THREE.CylinderGeometry(0.11, 0.11, 0.42, 10),
    ),
    sweeperShoulder: trackGeo(
      uniqueGeometries,
      'hub_sweeper_shoulder',
      new THREE.BoxGeometry(0.14, 0.1, 0.18),
    ),
    sweeperPole: trackGeo(
      uniqueGeometries,
      'hub_sweeper_pole',
      new THREE.CylinderGeometry(0.018, 0.018, 1.32, 6),
    ),
    sweeperHead: trackGeo(uniqueGeometries, 'hub_sweeper_head', new THREE.BoxGeometry(0.36, 0.06, 0.11)),

    // Ambient: Off-Shift Runner
    runnerCollar: trackGeo(
      uniqueGeometries,
      'hub_runner_collar',
      new THREE.CylinderGeometry(0.14, 0.17, 0.08, 8),
    ),
    runnerFin: trackGeo(uniqueGeometries, 'hub_runner_fin', new THREE.BoxGeometry(0.08, 0.16, 0.18)),
    runnerKnee: trackGeo(uniqueGeometries, 'hub_runner_knee', new THREE.BoxGeometry(0.09, 0.11, 0.11)),
    runnerSatchel: trackGeo(uniqueGeometries, 'hub_runner_satchel', new THREE.BoxGeometry(0.2, 0.24, 0.1)),

    // Ambient: Crate Courier
    courierSpine: trackGeo(uniqueGeometries, 'hub_courier_spine', new THREE.BoxGeometry(0.16, 0.48, 0.14)),
    courierYoke: trackGeo(uniqueGeometries, 'hub_courier_yoke', new THREE.BoxGeometry(0.48, 0.09, 0.18)),
    courierCrate: trackGeo(uniqueGeometries, 'hub_courier_crate', new THREE.BoxGeometry(0.34, 0.24, 0.26)),

    // Diegetic overhead `!` beacon diamond
    beaconStem: trackGeo(uniqueGeometries, 'hub_beacon_stem', new THREE.OctahedronGeometry(0.11, 0)),
    beaconDot: trackGeo(uniqueGeometries, 'hub_beacon_dot', new THREE.OctahedronGeometry(0.06, 0)),
    beaconHalo: trackGeo(uniqueGeometries, 'hub_beacon_halo', new THREE.RingGeometry(0.17, 0.21, 4)),
  };

  sharedCache = {
    materials,
    geometries,
    uniqueGeometries,
  };
  return sharedCache;
}

/** Disposes and clears the shared Outpost-04 NPC geometry and material cache. */
export function disposeSharedHubNpcCache(): void {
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
  scale: readonly [number, number, number] = [1, 1, 1],
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  return mesh;
}

function attachRoleSilhouette(
  id: HubRoutineNpcId,
  bodyGroup: THREE.Group,
  equipmentGroup: THREE.Group,
  cache: SharedHubNpcCache,
): void {
  const geos = cache.geometries;
  const mats = cache.materials;

  const suitMat =
    id === 'pell'
      ? mats.pellSuit
      : id === 'solis'
        ? mats.solisSuit
        : id === 'kroll'
          ? mats.krollSuit
          : id === 'sump_sweeper'
            ? mats.sweeperSuit
            : id === 'offshift_runner'
              ? mats.runnerSuit
              : mats.courierSuit;

  const trimMat =
    id === 'pell'
      ? mats.pellTrim
      : id === 'solis'
        ? mats.solisCoat
        : id === 'kroll'
          ? mats.krollTrim
          : id === 'sump_sweeper'
            ? mats.sweeperTank
            : id === 'offshift_runner'
              ? mats.runnerTrim
              : mats.courierBrace;

  // Base humanoid chassis (grounded at y = 0)
  bodyGroup.add(
    makeMesh(`${id}_boot_l`, geos.boot, mats.bootSole, [-0.11, 0.055, 0.02]),
    makeMesh(`${id}_boot_r`, geos.boot, mats.bootSole, [0.11, 0.055, 0.02]),
    makeMesh(`${id}_leg_l`, geos.leg, mats.darkJoint, [-0.11, 0.42, 0]),
    makeMesh(`${id}_leg_r`, geos.leg, mats.darkJoint, [0.11, 0.42, 0]),
    makeMesh(`${id}_pelvis`, geos.pelvis, trimMat, [0, 0.79, 0]),
    makeMesh(`${id}_torso`, geos.torso, suitMat, [0, 1.11, 0]),
    makeMesh(`${id}_head`, geos.head, trimMat, [0, 1.56, 0]),
  );

  if (id === 'crate_courier') {
    // Forward-braced arms cradling the supply crate
    bodyGroup.add(
      makeMesh(`${id}_arm_l`, geos.arm, mats.darkJoint, [-0.26, 1.1, 0.14], [-0.95, 0, 0.08]),
      makeMesh(`${id}_arm_r`, geos.arm, mats.darkJoint, [0.26, 1.1, 0.14], [-0.95, 0, -0.08]),
    );
  } else if (id === 'sump_sweeper') {
    bodyGroup.add(
      makeMesh(`${id}_arm_l`, geos.arm, mats.darkJoint, [-0.26, 1.09, 0.03], [-0.2, 0, 0.08]),
      makeMesh(`${id}_arm_r`, geos.arm, mats.darkJoint, [0.26, 1.08, 0.12], [-0.75, 0, -0.1]),
    );
  } else {
    bodyGroup.add(
      makeMesh(`${id}_arm_l`, geos.arm, mats.darkJoint, [-0.26, 1.09, 0], [0, 0, 0.09]),
      makeMesh(`${id}_arm_r`, geos.arm, mats.darkJoint, [0.26, 1.09, 0], [0, 0, -0.09]),
    );
  }

  switch (id) {
    case 'pell': {
      equipmentGroup.add(
        makeMesh('pell_visor', geos.visorWide, mats.pellAccent, [0, 1.56, 0.12], [0, 0, 0], [1, 1, 1], false),
        makeMesh('pell_chest_rig', geos.pellChestRig, mats.pellTrim, [0, 1.16, 0.04]),
        makeMesh(
          'pell_chest_strip',
          geos.visorSlit,
          mats.pellAccent,
          [0, 1.21, 0.18],
          [0, 0, 0],
          [1.2, 0.9, 0.4],
          false,
        ),
        makeMesh('pell_pauldron_l', geos.pellPauldron, mats.pellTrim, [-0.28, 1.35, 0], [0, 0, 0.14]),
        makeMesh('pell_pauldron_r', geos.pellPauldron, mats.pellTrim, [0.28, 1.35, 0], [0, 0, -0.14]),
        makeMesh('pell_cargo_pack', geos.pellCargoPack, mats.pellSuit, [0, 1.15, -0.18]),
        makeMesh('pell_hip_canister_l', geos.hipCanister, mats.pellAccent, [-0.2, 0.78, 0.04]),
        makeMesh('pell_hip_canister_r', geos.hipCanister, mats.pellTrim, [0.2, 0.78, 0.04]),
      );
      break;
    }
    case 'solis': {
      equipmentGroup.add(
        makeMesh(
          'solis_visor',
          geos.visorSlit,
          mats.solisOptic,
          [0, 1.56, 0.12],
          [0, 0, 0],
          [1, 1, 1],
          false,
        ),
        makeMesh(
          'solis_monocle',
          geos.solisMonocle,
          mats.solisOptic,
          [0.075, 1.59, 0.14],
          [Math.PI / 2, 0, 0],
          [1, 1, 1],
          false,
        ),
        makeMesh('solis_collar', geos.solisCollar, mats.solisCoat, [0, 1.39, 0]),
        makeMesh('solis_coat_back', geos.solisCoatFlap, mats.solisCoat, [0, 0.68, -0.13], [0.08, 0, 0]),
        makeMesh('solis_prism_mast', geos.solisPrismMast, mats.solisCoat, [-0.14, 1.54, -0.14], [0, 0, 0.08]),
        makeMesh(
          'solis_prism_beacon',
          geos.beaconDot,
          mats.solisOptic,
          [-0.15, 1.74, -0.14],
          [0, 0, 0],
          [0.85, 0.85, 0.85],
          false,
        ),
      );
      break;
    }
    case 'kroll': {
      equipmentGroup.add(
        makeMesh(
          'kroll_visor',
          geos.visorSlit,
          mats.krollOptic,
          [0, 1.55, 0.12],
          [0, 0, 0],
          [0.9, 1, 1],
          false,
        ),
        makeMesh('kroll_hood', geos.krollHood, mats.krollSuit, [0, 1.66, -0.02], [-0.14, 0, 0]),
        makeMesh('kroll_chest_slate', geos.krollChestSlate, mats.krollTrim, [0, 1.15, 0.13]),
        makeMesh(
          'kroll_slate_screen',
          geos.visorSlit,
          mats.krollOptic,
          [0, 1.15, 0.175],
          [0, 0, 0],
          [0.9, 1.5, 0.25],
          false,
        ),
        makeMesh('kroll_antenna_l', geos.krollAntenna, mats.krollTrim, [-0.12, 1.56, -0.16], [-0.1, 0, 0.08]),
        makeMesh('kroll_antenna_r', geos.krollAntenna, mats.krollTrim, [0.12, 1.56, -0.16], [-0.1, 0, -0.08]),
      );
      break;
    }
    case 'sump_sweeper': {
      equipmentGroup.add(
        makeMesh(
          'sweeper_visor',
          geos.visorSlit,
          mats.sweeperAccent,
          [0, 1.55, 0.12],
          [0, 0, 0],
          [0.85, 0.9, 1],
          false,
        ),
        makeMesh('sweeper_tank', geos.sweeperTank, mats.sweeperTank, [0, 1.16, -0.18]),
        makeMesh('sweeper_shoulder_l', geos.sweeperShoulder, mats.sweeperAccent, [-0.25, 1.32, 0]),
        makeMesh('sweeper_shoulder_r', geos.sweeperShoulder, mats.sweeperTank, [0.25, 1.32, 0]),
        makeMesh('sweeper_pole', geos.sweeperPole, mats.sweeperTank, [0.26, 0.68, 0.34], [0.42, 0, -0.1]),
        makeMesh('sweeper_head', geos.sweeperHead, mats.sweeperAccent, [0.29, 0.06, 0.62], [0, 0.15, 0]),
      );
      break;
    }
    case 'offshift_runner': {
      equipmentGroup.add(
        makeMesh(
          'runner_visor',
          geos.visorSlit,
          mats.runnerOptic,
          [0, 1.56, 0.12],
          [0, 0, 0],
          [0.85, 0.85, 1],
          false,
        ),
        makeMesh('runner_collar', geos.runnerCollar, mats.runnerTrim, [0, 1.39, 0.01]),
        makeMesh('runner_fin_l', geos.runnerFin, mats.runnerTrim, [-0.22, 1.32, -0.04], [0, 0, 0.24]),
        makeMesh('runner_fin_r', geos.runnerFin, mats.runnerTrim, [0.22, 1.32, -0.04], [0, 0, -0.24]),
        makeMesh('runner_knee_l', geos.runnerKnee, mats.runnerTrim, [-0.11, 0.44, 0.06]),
        makeMesh('runner_knee_r', geos.runnerKnee, mats.runnerTrim, [0.11, 0.44, 0.06]),
        makeMesh('runner_satchel', geos.runnerSatchel, mats.runnerOptic, [-0.17, 0.86, -0.1], [0, 0, 0.1]),
      );
      break;
    }
    case 'crate_courier': {
      equipmentGroup.add(
        makeMesh(
          'courier_visor',
          geos.visorWide,
          mats.courierHazard,
          [0, 1.56, 0.12],
          [0, 0, 0],
          [0.95, 0.9, 1],
          false,
        ),
        makeMesh('courier_spine', geos.courierSpine, mats.courierBrace, [0, 1.15, -0.17]),
        makeMesh('courier_yoke', geos.courierYoke, mats.courierHazard, [0, 1.38, -0.06]),
        makeMesh('courier_crate', geos.courierCrate, mats.courierCrate, [0, 0.98, 0.31]),
        makeMesh(
          'courier_crate_band',
          geos.visorSlit,
          mats.courierHazard,
          [0, 0.98, 0.445],
          [0, 0, 0],
          [1.6, 1.1, 0.2],
          false,
        ),
      );
      break;
    }
  }
}

function createNpcSlot(id: HubRoutineNpcId, cache: SharedHubNpcCache): HubNpcRuntimeSlot {
  const profile = HUB_NPC_PROFILES[id];
  const root = new THREE.Group();
  root.name = `hub_npc_${id}`;
  root.visible = false;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = `hub_npc_body_${id}`;
  bodyGroup.scale.set(profile.bodyScale[0], profile.bodyScale[1], profile.bodyScale[2]);

  const equipmentGroup = new THREE.Group();
  equipmentGroup.name = `hub_npc_equipment_${id}`;

  attachRoleSilhouette(id, bodyGroup, equipmentGroup, cache);
  bodyGroup.add(equipmentGroup);
  root.add(bodyGroup);

  let beaconGroup: THREE.Group | null = null;
  let beaconDiamond: THREE.Mesh | null = null;
  let beaconDot: THREE.Mesh | null = null;
  let beaconMat: THREE.MeshStandardNodeMaterial | null = null;

  if (profile.category === 'triad') {
    beaconMat = new THREE.MeshStandardNodeMaterial({
      color: BEACON_COLOR_HEX,
      emissive: BEACON_COLOR_HEX,
      emissiveIntensity: BEACON_EMISSIVE_BASE,
      roughness: 0.2,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    beaconMat.name = `hub_npc_beacon_mat_${id}`;

    beaconGroup = new THREE.Group();
    beaconGroup.name = `hub_npc_beacon_${id}`;
    beaconGroup.position.set(0, BEACON_BASE_Y, 0);
    beaconGroup.visible = false;

    beaconDiamond = makeMesh(
      `hub_npc_beacon_stem_${id}`,
      cache.geometries.beaconStem,
      beaconMat,
      [0, 0.1, 0],
      [0, 0, 0],
      [0.72, 1.85, 0.72],
      false,
    );
    beaconDot = makeMesh(
      `hub_npc_beacon_dot_${id}`,
      cache.geometries.beaconDot,
      beaconMat,
      [0, -0.2, 0],
      [0, 0, 0],
      [1, 1, 1],
      false,
    );
    const beaconHalo = makeMesh(
      `hub_npc_beacon_halo_${id}`,
      cache.geometries.beaconHalo,
      beaconMat,
      [0, -0.02, 0],
      [Math.PI / 2, Math.PI / 4, 0],
      [1, 1, 1],
      false,
    );

    beaconGroup.add(beaconDiamond, beaconDot, beaconHalo);
    root.add(beaconGroup);
  }

  return {
    id,
    category: profile.category,
    root,
    bodyGroup,
    equipmentGroup,
    beaconGroup,
    beaconDiamond,
    beaconDot,
    beaconMat,
    initialized: false,
    currentX: 0,
    currentZ: 0,
    currentYaw: 0,
    animPhase: 0,
    beaconPhase: 0,
    lastSeenGen: -1,
  };
}

function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Creates a pre-allocated Outpost-04 Living NPC & Debrief Beacon 3D View covering all 3
 * Named Hub Triad operators (`pell`, `solis`, `kroll`) and 3 Ambient Outpost Crew
 * (`sump_sweeper`, `offshift_runner`, `crate_courier`).
 */
export function createHubNpcView(parent?: THREE.Object3D): HubNpcView {
  const cache = getSharedHubNpcCache();

  const group = new THREE.Group();
  group.name = 'hub_npcs';
  if (parent) {
    parent.add(group);
  }

  const slots: HubNpcRuntimeSlot[] = HUB_ROUTINE_NPC_IDS.map((id) => createNpcSlot(id, cache));
  const slotById = {} as Record<HubRoutineNpcId, HubNpcRuntimeSlot>;
  for (const slot of slots) {
    slotById[slot.id] = slot;
    group.add(slot.root);
  }

  let syncGen = 0;
  let visibleCountCached = 0;
  let activeBeaconCountCached = 0;
  let disposed = false;

  return {
    group,
    slots,
    getSlot(id) {
      return slotById[id];
    },
    sync(routinesSnap, debriefsSnap, dtS = 1 / 60) {
      if (disposed) return;

      const safeDt = typeof dtS === 'number' && Number.isFinite(dtS) && dtS > 0 ? dtS : 0;

      if (!routinesSnap || !Array.isArray(routinesSnap.npcs)) {
        for (const slot of slots) {
          slot.root.visible = false;
          slot.initialized = false;
          if (slot.beaconGroup) {
            slot.beaconGroup.visible = false;
          }
        }
        visibleCountCached = 0;
        activeBeaconCountCached = 0;
        return;
      }

      syncGen += 1;
      let visible = 0;
      let activeBeacons = 0;

      const posAlpha = safeDt > 0 ? 1 - Math.exp(-POS_SMOOTH_RATE * safeDt) : 0;
      const yawAlpha = safeDt > 0 ? 1 - Math.exp(-YAW_SMOOTH_RATE * safeDt) : 0;

      for (const npcSnap of routinesSnap.npcs) {
        const slot = slotById[npcSnap.id as keyof typeof slotById];
        if (!slot) continue;

        slot.lastSeenGen = syncGen;
        slot.root.visible = true;
        visible += 1;

        const targetYaw = normalizeYaw(npcSnap.facingYaw);
        const dx = npcSnap.x - slot.currentX;
        const dz = npcSnap.z - slot.currentZ;
        const dist = Math.hypot(dx, dz);

        if (!slot.initialized || safeDt >= 0.5 || dist > TELEPORT_SNAP_DISTANCE) {
          slot.currentX = npcSnap.x;
          slot.currentZ = npcSnap.z;
          slot.currentYaw = targetYaw;
          slot.initialized = true;
        } else {
          slot.currentX += dx * posAlpha;
          slot.currentZ += dz * posAlpha;
          slot.currentYaw = normalizeYaw(
            slot.currentYaw + shortestAngleDelta(slot.currentYaw, targetYaw) * yawAlpha,
          );
        }

        slot.root.position.set(slot.currentX, 0, slot.currentZ);
        slot.root.rotation.y = slot.currentYaw;

        // Deterministic cosmetic gait / breathing motion (zero allocations).
        const isMoving = npcSnap.state === 'moving';
        slot.animPhase += safeDt * (isMoving ? 8.5 : 2.2);
        if (isMoving) {
          slot.bodyGroup.position.y = Math.abs(Math.sin(slot.animPhase)) * 0.035;
          slot.bodyGroup.rotation.x = 0.06;
        } else {
          slot.bodyGroup.position.y = Math.sin(slot.animPhase) * 0.012;
          slot.bodyGroup.rotation.x = 0;
        }

        // Diegetic pulsing overhead `!` beacon diamond for triad operators (`pell`, `solis`, `kroll`).
        let beaconActive = false;
        if (slot.category === 'triad' && slot.beaconGroup && slot.beaconMat) {
          const opBeacon = debriefsSnap?.operators?.[slot.id as HubTriadId];
          beaconActive = Boolean(opBeacon && (opBeacon.hasUnread || opBeacon.overheadMarker === '!'));
          slot.beaconGroup.visible = beaconActive;

          if (beaconActive) {
            slot.beaconPhase += safeDt * BEACON_PULSE_SPEED;
            const wave = 0.5 + 0.5 * Math.sin(slot.beaconPhase * 2);
            slot.beaconGroup.position.y = BEACON_BASE_Y + Math.sin(slot.beaconPhase) * BEACON_BOB_AMPLITUDE;
            slot.beaconGroup.rotation.y = slot.beaconPhase * 0.7;
            const scale = 0.94 + 0.16 * wave;
            slot.beaconGroup.scale.set(scale, scale, scale);
            slot.beaconMat.emissiveIntensity = BEACON_EMISSIVE_BASE + BEACON_EMISSIVE_PULSE * wave;
            activeBeacons += 1;
          }
        }

        slot.root.userData.npcId = npcSnap.id;
        slot.root.userData.category = npcSnap.category;
        slot.root.userData.state = npcSnap.state;
        slot.root.userData.beaconActive = beaconActive;
      }

      // Hide any slot omitted from a partial snapshot.
      for (const slot of slots) {
        if (slot.lastSeenGen !== syncGen) {
          slot.root.visible = false;
          slot.initialized = false;
          if (slot.beaconGroup) {
            slot.beaconGroup.visible = false;
          }
        }
      }

      visibleCountCached = visible;
      activeBeaconCountCached = activeBeacons;
    },
    visibleCount() {
      return visibleCountCached;
    },
    activeBeaconCount() {
      return activeBeaconCountCached;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      visibleCountCached = 0;
      activeBeaconCountCached = 0;

      for (const slot of slots) {
        slot.root.visible = false;
        if (slot.beaconGroup) {
          slot.beaconGroup.visible = false;
        }
        slot.beaconMat?.dispose();
      }

      group.clear();
      group.removeFromParent();
    },
  };
}
