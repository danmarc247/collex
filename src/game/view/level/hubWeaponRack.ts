/**
 * Physical Outpost-04 Hub Weapon Rack & Rig Inspection Pad (`projection_sanctuary`).
 *
 * Renders an industrial steel weapon rack beside Dr. Maren Solis's optics workbench displaying
 * all 5 Sector 01 hard sci-fi weapon silhouettes (`halberd`, `baton`, `shotgun`, `rifle`,
 * `proptool`), instanced bay status headers, and a 75-instance (`5 × 15`) calibration pip
 * matrix driven by TSL node shaders (`three/webgpu` + `three/tsl`).
 *
 * Adjacent to Solis, renders the glowing floor Rig Inspection Pad with TSL concentric
 * reticle rings and proximity/active highlight when Unit K-04 steps onto the pad.
 *
 * Pure view-layer projection: reads `WeaponRackState` strictly read-only, allocates zero objects
 * per frame in `sync()`, and is compatible with both WebGPU and `?forceWebGL=1` (WebGL 2).
 */
import {
  atan,
  color,
  float,
  fract,
  instancedBufferAttribute,
  instancedDynamicBufferAttribute,
  length,
  mix,
  smoothstep,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { WEAPON_CLASS_NAMES, WEAPON_CLASSES, type WeaponClass } from '../../../sim/items/types';
import { MAX_RACK_CALIBRATION, type WeaponRackState } from '../../../sim/items/weaponRack';

export interface HubRackPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface PlayerPosLike {
  readonly x: number;
  readonly z: number;
  readonly y?: number;
}

/** Dr. Maren Solis's Outpost-04 station (`gaffer` / optics bay) coordinates in `projection_sanctuary`. */
export const SOLIS_STATION_POSITION: HubRackPosition = Object.freeze({ x: 23.5, y: 0, z: 32.5 });

/** Industrial weapon rack placement on walkable floor beside Dr. Maren Solis's bench. */
export const HUB_WEAPON_RACK_POSITION: HubRackPosition = Object.freeze({ x: 21.15, y: 0, z: 32.35 });
export const HUB_WEAPON_RACK_ROTATION_Y = 0.22;

/** Glowing floor Rig Inspection Pad coordinates adjacent to Dr. Maren Solis and the weapon rack. */
export const RIG_INSPECTION_PAD_POSITION: HubRackPosition = Object.freeze({ x: 21.95, y: 0, z: 31.05 });
export const RIG_INSPECTION_PAD_RADIUS = 1.15;
export const RIG_INSPECTION_PAD_PROXIMITY_RADIUS = 2.1;

export const CALIBRATION_PIPS_PER_SLOT = MAX_RACK_CALIBRATION;
export const HUB_WEAPON_SLOT_ORDER: readonly WeaponClass[] = WEAPON_CLASSES;

export const HUB_WEAPON_COLORS = {
  steelFrame: 0x262b33,
  darkSteel: 0x161a20,
  rubber: 0x101216,
  unlockedTitanium: 0x8692a2,
  lockedSilhouette: 0x171b22,
  cyan: 0x18e0d0,
  sodium: 0xffb347,
  dimLocked: 0x0b1218,
} as const;

export interface WeaponRackSlotRig {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshStandardNodeMaterial;
  readonly accentMaterial: THREE.MeshStandardNodeMaterial;
  isUnlocked(): boolean;
  calibrationLevel(): number;
}

export interface HubWeaponRackRig {
  readonly group: THREE.Group;
  readonly rackGroup: THREE.Group;
  readonly padGroup: THREE.Group;
  readonly padPosition: HubRackPosition;
  readonly slots: Readonly<Record<WeaponClass, WeaponRackSlotRig>>;
  readonly slotBayMesh: THREE.InstancedMesh;
  readonly calibrationPipsMesh: THREE.InstancedMesh;
  readonly padBeaconMesh: THREE.InstancedMesh;
  readonly padDiscMesh: THREE.Mesh;
  sync(rackState: WeaponRackState, playerPos: PlayerPosLike | null | undefined, pulsePhase: number): void;
  isPlayerOnPad(x: number, z: number): boolean;
  isPlayerHighlighted(): boolean;
  dispose(): void;
}

interface InternalSlotState {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshStandardNodeMaterial;
  readonly accentMaterial: THREE.MeshStandardNodeMaterial;
  readonly uUnlock: THREE.UniformNode<'float', number>;
  readonly uCalib: THREE.UniformNode<'float', number>;
  readonly uPulse: THREE.UniformNode<'float', number>;
  unlocked: boolean;
  calibration: number;
}

const SLOT_SPACING = 0.44;
const SLOT_COUNT = WEAPON_CLASSES.length;
const TOTAL_PIPS = SLOT_COUNT * CALIBRATION_PIPS_PER_SLOT;

function clampCalibration(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const intVal = Math.trunc(value);
  if (intVal <= 0) return 0;
  return Math.min(intVal, MAX_RACK_CALIBRATION);
}

function createSlotMaterials(weaponClass: WeaponClass): {
  bodyMaterial: THREE.MeshStandardNodeMaterial;
  accentMaterial: THREE.MeshStandardNodeMaterial;
  uUnlock: THREE.UniformNode<'float', number>;
  uCalib: THREE.UniformNode<'float', number>;
  uPulse: THREE.UniformNode<'float', number>;
} {
  const uUnlock = uniform(0);
  const uCalib = uniform(0);
  const uPulse = uniform(0.5);

  const cyanC = color(HUB_WEAPON_COLORS.cyan);
  const sodiumC = color(HUB_WEAPON_COLORS.sodium);
  const lockedC = color(HUB_WEAPON_COLORS.lockedSilhouette);
  const unlockedBodyC = color(HUB_WEAPON_COLORS.unlockedTitanium);
  const dimGlowC = color(HUB_WEAPON_COLORS.dimLocked);

  const glowTint = mix(cyanC, sodiumC, uCalib.mul(0.55));

  const bodyMaterial = new THREE.MeshStandardNodeMaterial();
  bodyMaterial.name = `hub_rack_body_${weaponClass}`;
  bodyMaterial.colorNode = mix(lockedC, unlockedBodyC, uUnlock);
  bodyMaterial.roughnessNode = mix(float(0.84), float(0.3), uUnlock);
  bodyMaterial.metalnessNode = mix(float(0.42), float(0.86), uUnlock);
  bodyMaterial.emissiveNode = mix(
    dimGlowC.mul(0.05),
    glowTint.mul(float(0.14).add(uCalib.mul(0.28)).add(uPulse.mul(0.12))),
    uUnlock,
  );

  const accentMaterial = new THREE.MeshStandardNodeMaterial();
  accentMaterial.name = `hub_rack_accent_${weaponClass}`;
  accentMaterial.colorNode = mix(lockedC, glowTint, uUnlock);
  accentMaterial.roughnessNode = mix(float(0.75), float(0.2), uUnlock);
  accentMaterial.metalnessNode = mix(float(0.25), float(0.12), uUnlock);
  accentMaterial.emissiveNode = mix(
    dimGlowC.mul(0.04),
    glowTint.mul(float(0.95).add(uCalib.mul(0.95)).add(uPulse.mul(0.35))),
    uUnlock,
  );

  return { bodyMaterial, accentMaterial, uUnlock, uCalib, uPulse };
}

function addPart(
  slotGroup: THREE.Group,
  geos: THREE.BufferGeometry[],
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: readonly [number, number, number],
  rot: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  geo.name = name;
  geos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  slotGroup.add(mesh);
  return mesh;
}

function buildHalberdSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  addPart(
    group,
    geos,
    'halberd_pole',
    new THREE.CylinderGeometry(0.017, 0.019, 1.16, 12),
    bodyMat,
    [0, 0.68, 0],
  );
  addPart(
    group,
    geos,
    'halberd_side_rail',
    new THREE.CylinderGeometry(0.006, 0.006, 0.72, 8),
    bodyMat,
    [0.026, 0.74, 0],
  );
  addPart(
    group,
    geos,
    'halberd_signal_conduit',
    new THREE.CylinderGeometry(0.005, 0.005, 0.66, 6),
    accentMat,
    [-0.02, 0.74, 0.012],
  );
  addPart(
    group,
    geos,
    'halberd_mixer_butt',
    new THREE.BoxGeometry(0.072, 0.16, 0.078),
    bodyMat,
    [0, 0.09, 0],
  );
  addPart(
    group,
    geos,
    'halberd_emitter_housing',
    new THREE.BoxGeometry(0.145, 0.25, 0.125),
    bodyMat,
    [0.02, 1.24, 0],
  );
  addPart(
    group,
    geos,
    'halberd_speaker_cone',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.005),
        new THREE.Vector2(0.022, -0.005),
        new THREE.Vector2(0.052, -0.024),
        new THREE.Vector2(0.062, 0.0),
      ],
      16,
    ),
    bodyMat,
    [0.02, 1.24, 0.064],
    [Math.PI / 2, 0, 0],
  );
  addPart(
    group,
    geos,
    'halberd_speaker_ring',
    new THREE.TorusGeometry(0.058, 0.006, 6, 16),
    accentMat,
    [0.02, 1.24, 0.068],
  );
  addPart(
    group,
    geos,
    'halberd_prong_left',
    new THREE.CylinderGeometry(0.006, 0.009, 0.16, 8),
    accentMat,
    [0.02, 1.46, -0.038],
  );
  addPart(
    group,
    geos,
    'halberd_prong_right',
    new THREE.CylinderGeometry(0.006, 0.009, 0.16, 8),
    accentMat,
    [0.02, 1.46, 0.038],
  );
}

function buildBatonSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  addPart(
    group,
    geos,
    'baton_grip',
    new THREE.CylinderGeometry(0.022, 0.025, 0.24, 12),
    bodyMat,
    [0, 0.24, 0],
  );
  addPart(
    group,
    geos,
    'baton_handguard',
    new THREE.CylinderGeometry(0.04, 0.03, 0.04, 14),
    bodyMat,
    [0, 0.37, 0],
  );
  addPart(
    group,
    geos,
    'baton_core_shaft',
    new THREE.CylinderGeometry(0.017, 0.019, 0.56, 12),
    bodyMat,
    [0, 0.67, 0],
  );
  for (let i = 0; i < 5; i++) {
    addPart(
      group,
      geos,
      `baton_inductor_coil_${i}`,
      new THREE.TorusGeometry(0.028, 0.006, 6, 14),
      bodyMat,
      [0, 0.52 + i * 0.065, 0],
      [Math.PI / 2, 0, 0],
    );
  }
  addPart(
    group,
    geos,
    'baton_arc_bus',
    new THREE.CylinderGeometry(0.006, 0.006, 0.42, 6),
    accentMat,
    [0.022, 0.68, 0.01],
  );
  addPart(
    group,
    geos,
    'baton_tip_collar',
    new THREE.CylinderGeometry(0.026, 0.018, 0.06, 12),
    bodyMat,
    [0, 0.98, 0],
  );
  addPart(group, geos, 'baton_arc_emitter', new THREE.SphereGeometry(0.03, 14, 10), accentMat, [0, 1.04, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    addPart(
      group,
      geos,
      `baton_electrode_${i}`,
      new THREE.CylinderGeometry(0.004, 0.005, 0.075, 5),
      accentMat,
      [Math.cos(a) * 0.03, 1.02, Math.sin(a) * 0.03],
      [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35],
    );
  }
}

function buildShotgunSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  // Mounted upright (muzzle toward +Y) inside a rack sub-pivot for clean vertical reading.
  const upright = new THREE.Group();
  upright.name = 'shotgun_upright_frame';
  upright.position.set(-0.04, 0.46, 0);
  upright.rotation.set(0, 0, Math.PI / 2);
  group.add(upright);

  const alongX: readonly [number, number, number] = [0, 0, -Math.PI / 2];
  addPart(
    upright,
    geos,
    'shotgun_stock',
    new THREE.BoxGeometry(0.26, 0.065, 0.052),
    bodyMat,
    [-0.2, 0.04, 0],
  );
  addPart(
    upright,
    geos,
    'shotgun_pistol_grip',
    new THREE.BoxGeometry(0.062, 0.125, 0.046),
    bodyMat,
    [-0.01, -0.02, 0],
    [0, 0, 0.25],
  );
  addPart(
    upright,
    geos,
    'shotgun_receiver',
    new THREE.BoxGeometry(0.28, 0.09, 0.078),
    bodyMat,
    [0.06, 0.065, 0],
  );
  addPart(
    upright,
    geos,
    'shotgun_barrel_left',
    new THREE.CylinderGeometry(0.021, 0.021, 0.56, 14),
    bodyMat,
    [0.44, 0.09, -0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_barrel_right',
    new THREE.CylinderGeometry(0.021, 0.021, 0.56, 14),
    bodyMat,
    [0.44, 0.09, 0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_chamber',
    new THREE.CylinderGeometry(0.026, 0.026, 0.3, 14),
    bodyMat,
    [0.32, 0.036, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_pump_grip',
    new THREE.CylinderGeometry(0.032, 0.032, 0.13, 14),
    bodyMat,
    [0.27, 0.024, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_bore_glow_left',
    new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12),
    accentMat,
    [0.72, 0.09, -0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_bore_glow_right',
    new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12),
    accentMat,
    [0.72, 0.09, 0.022],
    alongX,
  );
  addPart(
    upright,
    geos,
    'shotgun_pressure_gauge',
    new THREE.CylinderGeometry(0.017, 0.017, 0.012, 12),
    accentMat,
    [0.14, 0.04, 0.048],
    [Math.PI / 2, 0, 0],
  );
}

function buildRifleSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  const upright = new THREE.Group();
  upright.name = 'rifle_upright_frame';
  upright.position.set(-0.04, 0.42, 0);
  upright.rotation.set(0, 0, Math.PI / 2);
  group.add(upright);

  const alongX: readonly [number, number, number] = [0, 0, -Math.PI / 2];
  addPart(upright, geos, 'rifle_stock', new THREE.BoxGeometry(0.3, 0.075, 0.046), bodyMat, [-0.2, 0.04, 0]);
  addPart(
    upright,
    geos,
    'rifle_pistol_grip',
    new THREE.BoxGeometry(0.055, 0.115, 0.042),
    bodyMat,
    [-0.01, -0.02, 0],
    [0, 0, 0.25],
  );
  addPart(
    upright,
    geos,
    'rifle_receiver',
    new THREE.BoxGeometry(0.32, 0.076, 0.062),
    bodyMat,
    [0.11, 0.06, 0],
  );
  addPart(
    upright,
    geos,
    'rifle_rail_left',
    new THREE.BoxGeometry(0.76, 0.022, 0.013),
    bodyMat,
    [0.62, 0.06, -0.019],
  );
  addPart(
    upright,
    geos,
    'rifle_rail_right',
    new THREE.BoxGeometry(0.76, 0.022, 0.013),
    bodyMat,
    [0.62, 0.06, 0.019],
  );
  addPart(
    upright,
    geos,
    'rifle_charge_core',
    new THREE.BoxGeometry(0.7, 0.01, 0.01),
    accentMat,
    [0.62, 0.06, 0],
  );
  addPart(
    upright,
    geos,
    'rifle_muzzle_brake',
    new THREE.CylinderGeometry(0.022, 0.022, 0.055, 12),
    bodyMat,
    [1.01, 0.06, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'rifle_telephoto_scope',
    new THREE.CylinderGeometry(0.032, 0.036, 0.38, 14),
    bodyMat,
    [0.24, 0.14, 0],
    alongX,
  );
  addPart(
    upright,
    geos,
    'rifle_focus_ring',
    new THREE.TorusGeometry(0.038, 0.006, 6, 16),
    bodyMat,
    [0.28, 0.14, 0],
    [0, Math.PI / 2, 0],
  );
  addPart(
    upright,
    geos,
    'rifle_optic_lens',
    new THREE.CylinderGeometry(0.028, 0.028, 0.01, 14),
    accentMat,
    [0.435, 0.14, 0],
    alongX,
  );
}

function buildProptoolSilhouette(
  group: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  addPart(
    group,
    geos,
    'proptool_stand_pole',
    new THREE.CylinderGeometry(0.018, 0.02, 0.9, 12),
    bodyMat,
    [0, 0.52, 0],
  );
  addPart(
    group,
    geos,
    'proptool_gaffer_grip',
    new THREE.CylinderGeometry(0.025, 0.025, 0.2, 12),
    bodyMat,
    [0, 0.22, 0],
  );
  addPart(
    group,
    geos,
    'proptool_yoke_base',
    new THREE.BoxGeometry(0.11, 0.032, 0.045),
    bodyMat,
    [0, 0.96, 0],
  );
  addPart(
    group,
    geos,
    'proptool_yoke_arm_left',
    new THREE.BoxGeometry(0.014, 0.15, 0.032),
    bodyMat,
    [-0.052, 1.03, 0],
  );
  addPart(
    group,
    geos,
    'proptool_yoke_arm_right',
    new THREE.BoxGeometry(0.014, 0.15, 0.032),
    bodyMat,
    [0.052, 1.03, 0],
  );
  addPart(
    group,
    geos,
    'proptool_lamp_can',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.05, 0.0),
        new THREE.Vector2(0.075, 0.03),
        new THREE.Vector2(0.082, 0.16),
        new THREE.Vector2(0.088, 0.17),
        new THREE.Vector2(0.0, 0.17),
      ],
      18,
    ),
    bodyMat,
    [0, 1.02, 0],
    [0.24, 0, 0],
  );
  addPart(
    group,
    geos,
    'proptool_gel_lens',
    new THREE.CylinderGeometry(0.074, 0.074, 0.012, 18),
    accentMat,
    [0, 1.19, 0.042],
    [0.24, 0, 0],
  );
  const doorAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
  for (let i = 0; i < doorAngles.length; i++) {
    const r = doorAngles[i] as number;
    const ca = Math.cos(r);
    const sa = Math.sin(r);
    addPart(
      group,
      geos,
      `proptool_barn_door_${i}`,
      new THREE.BoxGeometry(0.125, 0.068, 0.006),
      bodyMat,
      [sa * 0.092, 1.22, 0.045 + ca * 0.092],
      [ca * 0.45, r, 0],
    );
  }
}

const SILHOUETTE_BUILDERS: Record<
  WeaponClass,
  (
    group: THREE.Group,
    bodyMat: THREE.Material,
    accentMat: THREE.Material,
    geos: THREE.BufferGeometry[],
  ) => void
> = {
  halberd: buildHalberdSilhouette,
  baton: buildBatonSilhouette,
  shotgun: buildShotgunSilhouette,
  rifle: buildRifleSilhouette,
  proptool: buildProptoolSilhouette,
};

/**
 * Creates the Outpost-04 physical Weapon Rack & Rig Inspection Pad rig (`projection_sanctuary`).
 * Renders 5 Sector 01 hard sci-fi weapon silhouettes, instanced bay headers, a 75-pip calibration
 * matrix, and the glowing floor Rig Inspection Pad next to Dr. Maren Solis's station.
 */
export function createHubWeaponRackRig(parent?: THREE.Object3D): HubWeaponRackRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(name: string, geo: T): T => {
    geo.name = name;
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(name: string, mat: T): T => {
    mat.name = name;
    materials.push(mat);
    return mat;
  };

  const group = new THREE.Group();
  group.name = 'hub_weapon_rack_and_pad';
  if (parent) parent.add(group);

  // -------------------------------------------------------------------------
  // 1. Industrial Steel Weapon Rack Frame (beside Dr. Maren Solis)
  // -------------------------------------------------------------------------
  const rackGroup = new THREE.Group();
  rackGroup.name = 'hub_weapon_rack';
  rackGroup.position.set(HUB_WEAPON_RACK_POSITION.x, HUB_WEAPON_RACK_POSITION.y, HUB_WEAPON_RACK_POSITION.z);
  rackGroup.rotation.y = HUB_WEAPON_RACK_ROTATION_Y;
  group.add(rackGroup);

  const frameMat = trackMat(
    'hub_rack_steel_frame',
    new THREE.MeshStandardNodeMaterial({
      color: HUB_WEAPON_COLORS.steelFrame,
      roughness: 0.48,
      metalness: 0.78,
    }),
  );
  const darkBaseMat = trackMat(
    'hub_rack_dark_base',
    new THREE.MeshStandardNodeMaterial({
      color: HUB_WEAPON_COLORS.darkSteel,
      roughness: 0.65,
      metalness: 0.62,
    }),
  );

  const addFrameMesh = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: readonly [number, number, number],
    rot: readonly [number, number, number] = [0, 0, 0],
  ): THREE.Mesh => {
    trackGeo(name, geo);
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    rackGroup.add(m);
    return m;
  };

  // Heavy industrial plinth, twin I-beam uprights, backing grille, top header hood, lower cradle rail
  addFrameMesh('rack_base_plinth', new THREE.BoxGeometry(2.44, 0.14, 0.48), darkBaseMat, [0, 0.07, 0]);
  addFrameMesh('rack_upright_left', new THREE.BoxGeometry(0.11, 2.02, 0.22), frameMat, [-1.14, 1.06, -0.02]);
  addFrameMesh('rack_upright_right', new THREE.BoxGeometry(0.11, 2.02, 0.22), frameMat, [1.14, 1.06, -0.02]);
  addFrameMesh('rack_backplate', new THREE.BoxGeometry(2.18, 1.66, 0.05), darkBaseMat, [0, 1.12, -0.11]);
  addFrameMesh('rack_lower_rail', new THREE.BoxGeometry(2.24, 0.08, 0.24), frameMat, [0, 0.24, 0.02]);
  addFrameMesh('rack_top_crossbar', new THREE.BoxGeometry(2.4, 0.11, 0.28), frameMat, [0, 2.02, 0.01]);
  addFrameMesh(
    'rack_light_hood',
    new THREE.BoxGeometry(2.3, 0.06, 0.18),
    darkBaseMat,
    [0, 2.04, 0.18],
    [0.35, 0, 0],
  );

  // -------------------------------------------------------------------------
  // 2. Instanced Bay Status Headers (5 instances) & Calibration Pips (75 instances)
  // -------------------------------------------------------------------------
  const uRackPulse = uniform(0.5);

  const bayUnlockArray = new Float32Array(SLOT_COUNT);
  const bayUnlockAttr = new THREE.InstancedBufferAttribute(bayUnlockArray, 1);
  const bayUnlockNode = instancedDynamicBufferAttribute<'float'>(bayUnlockAttr, 'float');

  const bayMat = trackMat('hub_rack_bay_headers', new THREE.MeshStandardNodeMaterial());
  bayMat.colorNode = mix(
    color(HUB_WEAPON_COLORS.darkSteel),
    color(HUB_WEAPON_COLORS.cyan),
    bayUnlockNode.mul(0.65),
  );
  bayMat.roughnessNode = mix(float(0.6), float(0.22), bayUnlockNode);
  bayMat.metalnessNode = mix(float(0.65), float(0.25), bayUnlockNode);
  bayMat.emissiveNode = mix(
    color(HUB_WEAPON_COLORS.dimLocked).mul(0.05),
    mix(
      color(HUB_WEAPON_COLORS.cyan),
      color(HUB_WEAPON_COLORS.sodium),
      bayUnlockNode.sub(0.5).clamp(0, 1),
    ).mul(float(0.75).add(uRackPulse.mul(0.3))),
    bayUnlockNode,
  );

  const bayGeo = trackGeo('rack_bay_header_geo', new THREE.BoxGeometry(0.34, 0.055, 0.14));
  const slotBayMesh = new THREE.InstancedMesh(bayGeo, bayMat, SLOT_COUNT);
  slotBayMesh.name = 'hub_rack_slot_bays';
  slotBayMesh.castShadow = false;
  slotBayMesh.receiveShadow = false;

  const tempMat4 = new THREE.Matrix4();
  for (let i = 0; i < SLOT_COUNT; i++) {
    const slotX = (i - 2) * SLOT_SPACING;
    tempMat4.makeTranslation(slotX, 1.88, 0.06);
    slotBayMesh.setMatrixAt(i, tempMat4);
  }
  slotBayMesh.instanceMatrix.needsUpdate = true;
  slotBayMesh.userData.unlockAttr = bayUnlockAttr;
  rackGroup.add(slotBayMesh);

  // 75 calibration pips (5 weapons × 15 calibration pips)
  const pipStateArray = new Float32Array(TOTAL_PIPS).fill(0.02);
  const pipHeatArray = new Float32Array(TOTAL_PIPS);
  for (let s = 0; s < SLOT_COUNT; s++) {
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      pipHeatArray[s * CALIBRATION_PIPS_PER_SLOT + p] = p / (CALIBRATION_PIPS_PER_SLOT - 1);
    }
  }
  const pipStateAttr = new THREE.InstancedBufferAttribute(pipStateArray, 1);
  const pipHeatAttr = new THREE.InstancedBufferAttribute(pipHeatArray, 1);
  const pipStateNode = instancedDynamicBufferAttribute<'float'>(pipStateAttr, 'float');
  const pipHeatNode = instancedBufferAttribute<'float'>(pipHeatAttr, 'float');

  const pipActiveColor = mix(
    color(HUB_WEAPON_COLORS.cyan),
    color(HUB_WEAPON_COLORS.sodium),
    smoothstep(0.55, 0.95, pipHeatNode),
  );
  const pipMat = trackMat('hub_rack_calibration_pips', new THREE.MeshStandardNodeMaterial());
  pipMat.colorNode = mix(color(HUB_WEAPON_COLORS.darkSteel), pipActiveColor, pipStateNode);
  pipMat.roughnessNode = mix(float(0.75), float(0.18), pipStateNode);
  pipMat.metalnessNode = mix(float(0.4), float(0.1), pipStateNode);
  pipMat.emissiveNode = pipActiveColor.mul(pipStateNode).mul(float(1.15).add(uRackPulse.mul(0.25)));

  const pipGeo = trackGeo('rack_calibration_pip_geo', new THREE.BoxGeometry(0.036, 0.048, 0.022));
  const calibrationPipsMesh = new THREE.InstancedMesh(pipGeo, pipMat, TOTAL_PIPS);
  calibrationPipsMesh.name = 'hub_rack_calibration_pips';
  calibrationPipsMesh.castShadow = false;
  calibrationPipsMesh.receiveShadow = false;

  for (let s = 0; s < SLOT_COUNT; s++) {
    const slotX = (s - 2) * SLOT_SPACING;
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      const idx = s * CALIBRATION_PIPS_PER_SLOT + p;
      const pipY = 0.38 + p * 0.095;
      tempMat4.makeTranslation(slotX + 0.155, pipY, -0.055);
      calibrationPipsMesh.setMatrixAt(idx, tempMat4);
    }
  }
  calibrationPipsMesh.instanceMatrix.needsUpdate = true;
  calibrationPipsMesh.userData.stateAttr = pipStateAttr;
  calibrationPipsMesh.userData.heatAttr = pipHeatAttr;
  rackGroup.add(calibrationPipsMesh);

  // -------------------------------------------------------------------------
  // 3. Five Hard Sci-Fi Weapon Silhouette Slots
  // -------------------------------------------------------------------------
  const internalSlots: Record<WeaponClass, InternalSlotState> = {} as Record<WeaponClass, InternalSlotState>;
  const publicSlots: Record<WeaponClass, WeaponRackSlotRig> = {} as Record<WeaponClass, WeaponRackSlotRig>;

  for (let i = 0; i < SLOT_COUNT; i++) {
    const wc = WEAPON_CLASSES[i] as WeaponClass;
    const archetype = WEAPON_CLASS_NAMES[wc];
    const slotX = (i - 2) * SLOT_SPACING;

    const slotGroup = new THREE.Group();
    slotGroup.name = `rack_weapon_${wc}`;
    slotGroup.position.set(slotX - 0.025, 0.18, 0.04);
    slotGroup.rotation.set(-0.07, 0, 0);
    slotGroup.userData.weaponClass = wc;
    slotGroup.userData.archetype = archetype;
    rackGroup.add(slotGroup);

    const slotMats = createSlotMaterials(wc);
    materials.push(slotMats.bodyMaterial, slotMats.accentMaterial);
    SILHOUETTE_BUILDERS[wc](slotGroup, slotMats.bodyMaterial, slotMats.accentMaterial, geometries);

    const state: InternalSlotState = {
      weaponClass: wc,
      archetype,
      group: slotGroup,
      bodyMaterial: slotMats.bodyMaterial,
      accentMaterial: slotMats.accentMaterial,
      uUnlock: slotMats.uUnlock,
      uCalib: slotMats.uCalib,
      uPulse: slotMats.uPulse,
      unlocked: false,
      calibration: 0,
    };
    internalSlots[wc] = state;
    publicSlots[wc] = {
      weaponClass: wc,
      archetype,
      group: slotGroup,
      bodyMaterial: slotMats.bodyMaterial,
      accentMaterial: slotMats.accentMaterial,
      isUnlocked: () => state.unlocked,
      calibrationLevel: () => state.calibration,
    };
  }

  // -------------------------------------------------------------------------
  // 4. Glowing Floor Rig Inspection Pad (adjacent to Dr. Maren Solis)
  // -------------------------------------------------------------------------
  const padGroup = new THREE.Group();
  padGroup.name = 'hub_rig_inspection_pad';
  padGroup.position.set(
    RIG_INSPECTION_PAD_POSITION.x,
    RIG_INSPECTION_PAD_POSITION.y,
    RIG_INSPECTION_PAD_POSITION.z,
  );
  group.add(padGroup);

  const bezelGeo = trackGeo('pad_bezel_geo', new THREE.CylinderGeometry(1.18, 1.24, 0.03, 24));
  const bezelMesh = new THREE.Mesh(bezelGeo, frameMat);
  bezelMesh.name = 'pad_bezel';
  bezelMesh.position.set(0, 0.015, 0);
  bezelMesh.receiveShadow = true;
  padGroup.add(bezelMesh);

  const plateMat = trackMat(
    'hub_pad_inner_plate',
    new THREE.MeshStandardNodeMaterial({
      color: HUB_WEAPON_COLORS.rubber,
      roughness: 0.78,
      metalness: 0.25,
    }),
  );
  const plateGeo = trackGeo('pad_inner_plate_geo', new THREE.CylinderGeometry(0.96, 0.96, 0.02, 24));
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.name = 'pad_inner_plate';
  plateMesh.position.set(0, 0.018, 0);
  plateMesh.receiveShadow = true;
  padGroup.add(plateMesh);

  const uPadPulse = uniform(0.5);
  const uPadProximity = uniform(0);
  const uPadOn = uniform(0);

  const padDiscMat = trackMat(
    'hub_pad_tsl_disc',
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  const p = uv().sub(0.5).mul(2);
  const r = length(p);
  const ang = atan(p.y, p.x);

  const outerRing = smoothstep(0.06, 0.015, r.sub(0.86).abs());
  const midRing = smoothstep(0.045, 0.012, r.sub(0.6).abs());
  const innerCore = smoothstep(0.38, 0.04, r).mul(0.45);
  const tickMask = smoothstep(
    0.35,
    0.55,
    fract(
      ang
        .div(Math.PI * 2)
        .mul(16)
        .add(uPadPulse.mul(0.25)),
    ),
  );
  const tickRing = smoothstep(0.05, 0.015, r.sub(0.73).abs()).mul(tickMask);

  const padIdleVec = vec3(0.094, 0.878, 0.816); // #18e0d0 industrial cyan
  const padActiveVec = vec3(1.0, 0.702, 0.278); // #ffb347 sodium gold
  const padColor = mix(padIdleVec, padActiveVec, uPadProximity.mul(0.78).add(uPadOn.mul(0.22)));

  const pulseGain = float(0.75).add(uPadPulse.mul(0.25)).add(uPadProximity.mul(0.65)).add(uPadOn.mul(0.45));
  const discAlpha = outerRing.mul(0.95).add(midRing.mul(0.75)).add(tickRing.mul(0.65)).add(innerCore);
  const radialFade = smoothstep(1.02, 0.88, r);
  const finalAlpha = discAlpha
    .mul(radialFade)
    .mul(float(0.55).add(uPadProximity.mul(0.45)))
    .clamp(0, 1);

  padDiscMat.colorNode = vec4(padColor.mul(pulseGain), finalAlpha);

  const padDiscGeo = trackGeo('pad_disc_geo', new THREE.PlaneGeometry(2.36, 2.36));
  padDiscGeo.rotateX(-Math.PI / 2);
  const padDiscMesh = new THREE.Mesh(padDiscGeo, padDiscMat);
  padDiscMesh.name = 'pad_glow_disc';
  padDiscMesh.position.set(0, 0.032, 0);
  padDiscMesh.renderOrder = 3;
  padGroup.add(padDiscMesh);

  // 4 corner perimeter emitter beacons (1 InstancedMesh)
  const beaconMat = trackMat('hub_pad_corner_beacons', new THREE.MeshStandardNodeMaterial());
  const beaconColor = mix(color(HUB_WEAPON_COLORS.cyan), color(HUB_WEAPON_COLORS.sodium), uPadProximity);
  beaconMat.colorNode = beaconColor;
  beaconMat.roughnessNode = float(0.25);
  beaconMat.metalnessNode = float(0.3);
  beaconMat.emissiveNode = beaconColor.mul(float(0.65).add(uPadPulse.mul(0.35)).add(uPadProximity.mul(1.2)));

  const beaconGeo = trackGeo('pad_beacon_geo', new THREE.CylinderGeometry(0.045, 0.055, 0.08, 8));
  const padBeaconMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, 4);
  padBeaconMesh.name = 'pad_corner_beacons';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    tempMat4.makeTranslation(Math.cos(a) * 1.12, 0.05, Math.sin(a) * 1.12);
    padBeaconMesh.setMatrixAt(i, tempMat4);
  }
  padBeaconMesh.instanceMatrix.needsUpdate = true;
  padGroup.add(padBeaconMesh);

  let disposed = false;
  let playerOnPad = false;

  const isPlayerOnPad = (x: number, z: number): boolean => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const dx = x - RIG_INSPECTION_PAD_POSITION.x;
    const dz = z - RIG_INSPECTION_PAD_POSITION.z;
    return dx * dx + dz * dz <= RIG_INSPECTION_PAD_RADIUS * RIG_INSPECTION_PAD_RADIUS;
  };

  return {
    group,
    rackGroup,
    padGroup,
    padPosition: RIG_INSPECTION_PAD_POSITION,
    slots: publicSlots,
    slotBayMesh,
    calibrationPipsMesh,
    padBeaconMesh,
    padDiscMesh,
    isPlayerOnPad,
    isPlayerHighlighted: () => playerOnPad || uPadProximity.value > 0,
    sync(rackState: WeaponRackState, playerPos: PlayerPosLike | null | undefined, pulsePhase: number): void {
      if (disposed) return;
      const safePhase = Number.isFinite(pulsePhase) ? pulsePhase : 0;
      const pulse = 0.5 + 0.5 * Math.sin(safePhase);
      uRackPulse.value = pulse;
      uPadPulse.value = pulse;

      let bayDirty = false;
      let pipsDirty = false;

      for (let i = 0; i < SLOT_COUNT; i++) {
        const wc = WEAPON_CLASSES[i] as WeaponClass;
        const slot = internalSlots[wc];
        const unlocked = Boolean(rackState.unlocked[wc]);
        const cal = clampCalibration(rackState.calibration[wc]);

        slot.unlocked = unlocked;
        slot.calibration = cal;
        slot.uUnlock.value = unlocked ? 1 : 0;
        slot.uCalib.value = unlocked ? cal / MAX_RACK_CALIBRATION : 0;
        slot.uPulse.value = pulse;

        const bayVal = unlocked ? 0.55 + 0.45 * (cal / MAX_RACK_CALIBRATION) : 0;
        if (bayUnlockArray[i] !== bayVal) {
          bayUnlockArray[i] = bayVal;
          bayDirty = true;
        }

        const pipBase = i * CALIBRATION_PIPS_PER_SLOT;
        for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
          const pipVal = unlocked ? (p < cal ? 1.0 : 0.14) : 0.02;
          if (pipStateArray[pipBase + p] !== pipVal) {
            pipStateArray[pipBase + p] = pipVal;
            pipsDirty = true;
          }
        }
      }

      if (bayDirty) bayUnlockAttr.needsUpdate = true;
      if (pipsDirty) pipStateAttr.needsUpdate = true;

      let onPad = false;
      let proximity = 0;
      if (playerPos && Number.isFinite(playerPos.x) && Number.isFinite(playerPos.z)) {
        const dx = playerPos.x - RIG_INSPECTION_PAD_POSITION.x;
        const dz = playerPos.z - RIG_INSPECTION_PAD_POSITION.z;
        const distSq = dx * dx + dz * dz;
        const padRSq = RIG_INSPECTION_PAD_RADIUS * RIG_INSPECTION_PAD_RADIUS;
        const proxRSq = RIG_INSPECTION_PAD_PROXIMITY_RADIUS * RIG_INSPECTION_PAD_PROXIMITY_RADIUS;
        if (distSq <= padRSq) {
          onPad = true;
          proximity = 1;
        } else if (distSq < proxRSq) {
          const dist = Math.sqrt(distSq);
          const span = RIG_INSPECTION_PAD_PROXIMITY_RADIUS - RIG_INSPECTION_PAD_RADIUS;
          const t = span > 0 ? 1 - (dist - RIG_INSPECTION_PAD_RADIUS) / span : 0;
          proximity = 0.55 * t * t * (3 - 2 * t);
        }
      }

      playerOnPad = onPad;
      uPadOn.value = onPad ? 1 : 0;
      uPadProximity.value = proximity;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      playerOnPad = false;
      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
      geometries.length = 0;
      materials.length = 0;
      group.clear();
      group.removeFromParent();
    },
  };
}
