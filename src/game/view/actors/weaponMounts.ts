/**
 * 5-Weapon Attachment Sync & Shared Geometry/Material Cache for Unit K-04.
 *
 * Builds and caches procedural hard sci-fi geometries and `MeshStandardNodeMaterial`s
 * for all 5 Sector 01 weapon classes:
 * - `halberd`  (Sonic Pole-Cannon)
 * - `baton`    (Arc-Baton)
 * - `shotgun`  (Pneumatic Cannon)
 * - `rifle`    (Rail Rifle)
 * - `proptool` (Rigged Floodlight)
 *
 * Imports strictly from `three/webgpu` (never bare `three` or legacy WebGL renderers).
 * Swaps mounted weapon visibility in O(1) with zero per-swap geometry/material allocations
 * and read-only ECS projection.
 */
import * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../sim/items';

export type WeaponMaterialKey =
  | 'gunmetal'
  | 'steel'
  | 'titanium'
  | 'polymer'
  | 'rubber'
  | 'ochre'
  | 'copper'
  | 'rust'
  | 'emissiveCyan'
  | 'emissiveArc'
  | 'emissiveAmber'
  | 'emissiveMagenta'
  | 'emissiveCrimson';

export interface WeaponMountMeta {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly mountAxis: 'y' | 'x';
  readonly twoHanded: boolean;
  readonly foreGripOffset: readonly [number, number, number] | null;
}

export const WEAPON_MOUNT_META: Readonly<Record<WeaponClass, WeaponMountMeta>> = {
  halberd: {
    weaponClass: 'halberd',
    archetype: 'Sonic Pole-Cannon',
    mountAxis: 'y',
    twoHanded: true,
    foreGripOffset: [0, 0.36, 0],
  },
  baton: {
    weaponClass: 'baton',
    archetype: 'Arc-Baton',
    mountAxis: 'y',
    twoHanded: false,
    foreGripOffset: null,
  },
  shotgun: {
    weaponClass: 'shotgun',
    archetype: 'Pneumatic Cannon',
    mountAxis: 'x',
    twoHanded: true,
    foreGripOffset: [0.25, 0, 0],
  },
  rifle: {
    weaponClass: 'rifle',
    archetype: 'Rail Rifle',
    mountAxis: 'x',
    twoHanded: true,
    foreGripOffset: [0.26, 0, 0],
  },
  proptool: {
    weaponClass: 'proptool',
    archetype: 'Rigged Floodlight',
    mountAxis: 'y',
    twoHanded: false,
    foreGripOffset: null,
  },
};

export interface EquippedWeaponLike {
  readonly weaponClass?: WeaponClass | null;
}

export interface EquipmentSnapshotLike {
  readonly weapon?: EquippedWeaponLike | null;
}

export interface WeaponPartTemplate {
  readonly name: string;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly scale: readonly [number, number, number];
}

export interface CachedWeaponBlueprint {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly parts: readonly WeaponPartTemplate[];
}

export interface SharedWeaponCache {
  readonly materials: Readonly<Record<WeaponMaterialKey, THREE.MeshStandardNodeMaterial>>;
  readonly blueprints: Readonly<Record<WeaponClass, CachedWeaponBlueprint>>;
  readonly uniqueGeometries: ReadonlySet<THREE.BufferGeometry>;
}

export interface WeaponMountRig {
  readonly group: THREE.Group;
  readonly slots: Readonly<Record<WeaponClass, THREE.Group>>;
  syncWeapon(weaponClass: WeaponClass | null): void;
  currentWeapon(): WeaponClass | null;
  dispose(): void;
}

let sharedCache: SharedWeaponCache | null = null;
let sharedCacheRefs = 0;

function createSharedMaterials(): Readonly<Record<WeaponMaterialKey, THREE.MeshStandardNodeMaterial>> {
  const mat = (
    key: WeaponMaterialKey,
    params: ConstructorParameters<typeof THREE.MeshStandardNodeMaterial>[0],
  ): THREE.MeshStandardNodeMaterial => {
    const m = new THREE.MeshStandardNodeMaterial(params);
    m.name = `weapon_mat_${key}`;
    return m;
  };

  return {
    gunmetal: mat('gunmetal', { color: 0x3a3f47, roughness: 0.42, metalness: 0.74 }),
    steel: mat('steel', { color: 0x2b3036, roughness: 0.36, metalness: 0.8 }),
    titanium: mat('titanium', { color: 0xa3aab4, roughness: 0.26, metalness: 0.86 }),
    polymer: mat('polymer', { color: 0x111316, roughness: 0.76, metalness: 0.14 }),
    rubber: mat('rubber', { color: 0x0b0b0d, roughness: 0.88, metalness: 0.04 }),
    ochre: mat('ochre', { color: 0xd0861c, roughness: 0.38, metalness: 0.32 }),
    copper: mat('copper', { color: 0xb0643a, roughness: 0.26, metalness: 0.88 }),
    rust: mat('rust', { color: 0x4a2e1c, roughness: 0.56, metalness: 0.44 }),
    emissiveCyan: mat('emissiveCyan', {
      color: 0x18e0d0,
      emissive: 0x18e0d0,
      emissiveIntensity: 0.88,
      roughness: 0.2,
      metalness: 0.1,
    }),
    emissiveArc: mat('emissiveArc', {
      color: 0x8fd8ff,
      emissive: 0x8fd8ff,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.1,
    }),
    emissiveAmber: mat('emissiveAmber', {
      color: 0xffb347,
      emissive: 0xffb347,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.1,
    }),
    emissiveMagenta: mat('emissiveMagenta', {
      color: 0xff2e88,
      emissive: 0xff2e88,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.1,
    }),
    emissiveCrimson: mat('emissiveCrimson', {
      color: 0xff2442,
      emissive: 0xff2442,
      emissiveIntensity: 0.85,
      roughness: 0.24,
      metalness: 0.15,
    }),
  };
}

function makePart(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardNodeMaterial,
  position: readonly [number, number, number] = [0, 0, 0],
  rotation: readonly [number, number, number] = [0, 0, 0],
  scale: readonly [number, number, number] = [1, 1, 1],
): WeaponPartTemplate {
  return { name, geometry, material, position, rotation, scale };
}

function trackGeo<T extends THREE.BufferGeometry>(set: Set<THREE.BufferGeometry>, name: string, geo: T): T {
  geo.name = name;
  set.add(geo);
  return geo;
}

function buildHalberdBlueprint(
  mats: Readonly<Record<WeaponMaterialKey, THREE.MeshStandardNodeMaterial>>,
  geos: Set<THREE.BufferGeometry>,
): CachedWeaponBlueprint {
  const poleGeo = trackGeo(geos, 'halberd_pole', new THREE.CylinderGeometry(0.019, 0.021, 1.12, 14));
  const railGeo = trackGeo(geos, 'halberd_rail', new THREE.CylinderGeometry(0.007, 0.007, 0.7, 8));
  const conduitGeo = trackGeo(geos, 'halberd_conduit', new THREE.CylinderGeometry(0.004, 0.004, 0.62, 6));
  const gripGeo = trackGeo(geos, 'halberd_grip', new THREE.CylinderGeometry(0.025, 0.025, 0.16, 14));
  const buttGeo = trackGeo(geos, 'halberd_butt', new THREE.BoxGeometry(0.075, 0.18, 0.085));
  const buttCollarGeo = trackGeo(geos, 'halberd_butt_collar', new THREE.BoxGeometry(0.08, 0.035, 0.09));
  const ledGeo = trackGeo(geos, 'halberd_led', new THREE.SphereGeometry(0.009, 10, 6));
  const headGeo = trackGeo(geos, 'halberd_emitter_head', new THREE.BoxGeometry(0.16, 0.28, 0.14));
  const capGeo = trackGeo(geos, 'halberd_emitter_cap', new THREE.BoxGeometry(0.18, 0.045, 0.16));
  const coneGeo = trackGeo(
    geos,
    'halberd_speaker_cone',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.006),
        new THREE.Vector2(0.02, -0.005),
        new THREE.Vector2(0.056, -0.028),
        new THREE.Vector2(0.067, 0.0),
      ],
      20,
    ),
  );
  const ringGeo = trackGeo(geos, 'halberd_speaker_ring', new THREE.TorusGeometry(0.065, 0.006, 6, 20));
  const prongGeo = trackGeo(geos, 'halberd_prong', new THREE.CylinderGeometry(0.006, 0.009, 0.16, 8));

  const hy = 1.0;
  return {
    weaponClass: 'halberd',
    archetype: WEAPON_MOUNT_META.halberd.archetype,
    parts: [
      makePart('pole', poleGeo, mats.gunmetal, [0, 0.36, 0]),
      makePart('side_rail', railGeo, mats.titanium, [0.03, 0.42, 0]),
      makePart('signal_conduit', conduitGeo, mats.emissiveCyan, [-0.021, 0.44, 0.01]),
      makePart('grip_lower', gripGeo, mats.rubber, [0, 0, 0]),
      makePart('grip_upper', gripGeo, mats.rubber, [0, 0.36, 0]),
      makePart('mixer_butt', buttGeo, mats.polymer, [0, -0.27, 0]),
      makePart('mixer_collar', buttCollarGeo, mats.ochre, [0, -0.17, 0]),
      makePart('record_led', ledGeo, mats.emissiveCrimson, [0.026, -0.21, 0.044]),
      makePart('emitter_housing', headGeo, mats.ochre, [0.03, hy, 0]),
      makePart('emitter_cap_bottom', capGeo, mats.gunmetal, [0.03, hy - 0.15, 0]),
      makePart('emitter_cap_top', capGeo, mats.gunmetal, [0.03, hy + 0.15, 0]),
      makePart('speaker_cone_front', coneGeo, mats.polymer, [0.03, hy, 0.07], [Math.PI / 2, 0, 0]),
      makePart('speaker_cone_back', coneGeo, mats.polymer, [0.03, hy, -0.07], [-Math.PI / 2, 0, 0]),
      makePart('speaker_ring_front', ringGeo, mats.titanium, [0.03, hy, 0.072]),
      makePart('speaker_ring_back', ringGeo, mats.titanium, [0.03, hy, -0.072]),
      makePart('acoustic_prong_left', prongGeo, mats.emissiveCyan, [0.03, hy + 0.25, -0.042]),
      makePart('acoustic_prong_right', prongGeo, mats.emissiveCyan, [0.03, hy + 0.25, 0.042]),
    ],
  };
}

function buildBatonBlueprint(
  mats: Readonly<Record<WeaponMaterialKey, THREE.MeshStandardNodeMaterial>>,
  geos: Set<THREE.BufferGeometry>,
): CachedWeaponBlueprint {
  const gripGeo = trackGeo(geos, 'baton_grip', new THREE.CylinderGeometry(0.021, 0.024, 0.2, 14));
  const gripRingGeo = trackGeo(geos, 'baton_grip_ring', new THREE.TorusGeometry(0.023, 0.003, 6, 14));
  const guardGeo = trackGeo(geos, 'baton_guard', new THREE.CylinderGeometry(0.032, 0.026, 0.03, 16));
  const shaftGeo = trackGeo(geos, 'baton_shaft', new THREE.CylinderGeometry(0.015, 0.017, 0.44, 12));
  const coilGeo = trackGeo(geos, 'baton_coil', new THREE.TorusGeometry(0.024, 0.005, 6, 16));
  const arcBusGeo = trackGeo(geos, 'baton_arc_bus', new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6));
  const tipCollarGeo = trackGeo(geos, 'baton_tip_collar', new THREE.CylinderGeometry(0.022, 0.016, 0.05, 14));
  const tipNodeGeo = trackGeo(geos, 'baton_arc_tip', new THREE.SphereGeometry(0.024, 16, 10));
  const electrodeGeo = trackGeo(geos, 'baton_electrode', new THREE.CylinderGeometry(0.003, 0.004, 0.06, 5));

  const parts: WeaponPartTemplate[] = [
    makePart('insulated_grip', gripGeo, mats.rubber, [0, 0.02, 0]),
    makePart('handguard', guardGeo, mats.gunmetal, [0, 0.135, 0]),
    makePart('core_shaft', shaftGeo, mats.steel, [0, 0.37, 0]),
    makePart('arc_bus', arcBusGeo, mats.emissiveArc, [0.019, 0.37, 0]),
    makePart('tip_collar', tipCollarGeo, mats.gunmetal, [0, 0.6, 0]),
    makePart('arc_emitter', tipNodeGeo, mats.emissiveArc, [0, 0.64, 0]),
  ];

  for (let i = 0; i < 4; i++) {
    parts.push(
      makePart(`grip_ring_${i}`, gripRingGeo, mats.gunmetal, [0, -0.05 + i * 0.045, 0], [Math.PI / 2, 0, 0]),
    );
  }
  for (let i = 0; i < 6; i++) {
    parts.push(
      makePart(`copper_coil_${i}`, coilGeo, mats.copper, [0, 0.25 + i * 0.042, 0], [Math.PI / 2, 0, 0]),
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    parts.push(
      makePart(
        `electrode_${i}`,
        electrodeGeo,
        mats.titanium,
        [Math.cos(a) * 0.026, 0.62, Math.sin(a) * 0.026],
        [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4],
      ),
    );
  }

  return {
    weaponClass: 'baton',
    archetype: WEAPON_MOUNT_META.baton.archetype,
    parts,
  };
}

function buildShotgunBlueprint(
  mats: Readonly<Record<WeaponMaterialKey, THREE.MeshStandardNodeMaterial>>,
  geos: Set<THREE.BufferGeometry>,
): CachedWeaponBlueprint {
  const alongX: readonly [number, number, number] = [0, 0, -Math.PI / 2];
  const stockGeo = trackGeo(geos, 'shotgun_stock', new THREE.BoxGeometry(0.26, 0.06, 0.05));
  const pistolGripGeo = trackGeo(geos, 'shotgun_pistol_grip', new THREE.BoxGeometry(0.06, 0.12, 0.045));
  const receiverGeo = trackGeo(geos, 'shotgun_receiver', new THREE.BoxGeometry(0.26, 0.085, 0.075));
  const barrelGeo = trackGeo(geos, 'shotgun_barrel', new THREE.CylinderGeometry(0.02, 0.02, 0.52, 16));
  const muzzleRingGeo = trackGeo(
    geos,
    'shotgun_muzzle_ring',
    new THREE.CylinderGeometry(0.024, 0.024, 0.04, 16),
  );
  const boreGlowGeo = trackGeo(
    geos,
    'shotgun_bore_glow',
    new THREE.CylinderGeometry(0.013, 0.013, 0.005, 12),
  );
  const chamberGeo = trackGeo(geos, 'shotgun_chamber', new THREE.CylinderGeometry(0.024, 0.024, 0.26, 16));
  const pumpGeo = trackGeo(geos, 'shotgun_pump_grip', new THREE.CylinderGeometry(0.03, 0.03, 0.11, 16));
  const gaugeCaseGeo = trackGeo(
    geos,
    'shotgun_gauge_case',
    new THREE.CylinderGeometry(0.018, 0.018, 0.012, 14),
  );
  const gaugeFaceGeo = trackGeo(
    geos,
    'shotgun_gauge_face',
    new THREE.CylinderGeometry(0.014, 0.014, 0.004, 14),
  );

  return {
    weaponClass: 'shotgun',
    archetype: WEAPON_MOUNT_META.shotgun.archetype,
    parts: [
      makePart('stock', stockGeo, mats.polymer, [-0.2, 0.05, 0]),
      makePart('pistol_grip', pistolGripGeo, mats.rubber, [-0.01, -0.01, 0], [0, 0, 0.25]),
      makePart('receiver', receiverGeo, mats.gunmetal, [0.06, 0.07, 0]),
      makePart('barrel_left', barrelGeo, mats.steel, [0.42, 0.095, -0.022], alongX),
      makePart('barrel_right', barrelGeo, mats.steel, [0.42, 0.095, 0.022], alongX),
      makePart('muzzle_left', muzzleRingGeo, mats.polymer, [0.67, 0.095, -0.022], alongX),
      makePart('muzzle_right', muzzleRingGeo, mats.polymer, [0.67, 0.095, 0.022], alongX),
      makePart('bore_glow_left', boreGlowGeo, mats.emissiveAmber, [0.692, 0.095, -0.022], alongX),
      makePart('bore_glow_right', boreGlowGeo, mats.emissiveAmber, [0.692, 0.095, 0.022], alongX),
      makePart('chamber_left', chamberGeo, mats.rust, [0.3, 0.038, -0.026], alongX),
      makePart('chamber_right', chamberGeo, mats.rust, [0.3, 0.038, 0.026], alongX),
      makePart('pump_foregrip', pumpGeo, mats.rubber, [0.25, 0.022, 0], alongX),
      makePart('pressure_gauge_case', gaugeCaseGeo, mats.polymer, [0.14, 0.04, 0.045], [Math.PI / 2, 0, 0]),
      makePart(
        'pressure_gauge_face',
        gaugeFaceGeo,
        mats.emissiveAmber,
        [0.14, 0.04, 0.052],
        [Math.PI / 2, 0, 0],
      ),
    ],
  };
}

function buildRifleBlueprint(
  mats: Readonly<Record<WeaponMaterialKey, THREE.MeshStandardNodeMaterial>>,
  geos: Set<THREE.BufferGeometry>,
): CachedWeaponBlueprint {
  const alongX: readonly [number, number, number] = [0, 0, -Math.PI / 2];
  const stockGeo = trackGeo(geos, 'rifle_stock', new THREE.BoxGeometry(0.3, 0.075, 0.045));
  const gripGeo = trackGeo(geos, 'rifle_pistol_grip', new THREE.BoxGeometry(0.055, 0.11, 0.04));
  const receiverGeo = trackGeo(geos, 'rifle_receiver', new THREE.BoxGeometry(0.32, 0.075, 0.06));
  const railGeo = trackGeo(geos, 'rifle_accelerator_rail', new THREE.BoxGeometry(0.74, 0.022, 0.012));
  const chargeCoreGeo = trackGeo(geos, 'rifle_charge_core', new THREE.BoxGeometry(0.68, 0.006, 0.006));
  const foregripGeo = trackGeo(geos, 'rifle_foregrip', new THREE.CylinderGeometry(0.028, 0.028, 0.12, 14));
  const muzzleGeo = trackGeo(geos, 'rifle_muzzle_brake', new THREE.CylinderGeometry(0.02, 0.02, 0.05, 12));
  const scopeGeo = trackGeo(
    geos,
    'rifle_telephoto_scope',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.03, 0.0),
        new THREE.Vector2(0.03, 0.12),
        new THREE.Vector2(0.04, 0.14),
        new THREE.Vector2(0.044, 0.39),
        new THREE.Vector2(0.032, 0.41),
        new THREE.Vector2(0.0, 0.41),
      ],
      20,
    ),
  );
  const focusRingGeo = trackGeo(geos, 'rifle_focus_ring', new THREE.TorusGeometry(0.04, 0.006, 6, 20));
  const opticLensGeo = trackGeo(
    geos,
    'rifle_optic_lens',
    new THREE.CylinderGeometry(0.028, 0.028, 0.005, 16),
  );
  const scopeMountGeo = trackGeo(geos, 'rifle_scope_mount', new THREE.BoxGeometry(0.05, 0.04, 0.02));

  return {
    weaponClass: 'rifle',
    archetype: WEAPON_MOUNT_META.rifle.archetype,
    parts: [
      makePart('stock', stockGeo, mats.polymer, [-0.2, 0.04, 0]),
      makePart('pistol_grip', gripGeo, mats.rubber, [-0.01, -0.01, 0], [0, 0, 0.25]),
      makePart('receiver', receiverGeo, mats.gunmetal, [0.11, 0.06, 0]),
      makePart('rail_left', railGeo, mats.steel, [0.62, 0.06, -0.018]),
      makePart('rail_right', railGeo, mats.steel, [0.62, 0.06, 0.018]),
      makePart('charge_core', chargeCoreGeo, mats.emissiveCyan, [0.62, 0.06, 0]),
      makePart('foregrip', foregripGeo, mats.rubber, [0.26, 0.03, 0], alongX),
      makePart('muzzle_brake', muzzleGeo, mats.polymer, [1.0, 0.06, 0], alongX),
      makePart('telephoto_scope', scopeGeo, mats.gunmetal, [0.04, 0.14, 0], alongX),
      makePart('focus_ring', focusRingGeo, mats.titanium, [0.28, 0.14, 0], [0, Math.PI / 2, 0]),
      makePart('optic_lens', opticLensGeo, mats.emissiveArc, [0.453, 0.14, 0], alongX),
      makePart('scope_mount', scopeMountGeo, mats.gunmetal, [0.12, 0.105, 0]),
    ],
  };
}

function buildProptoolBlueprint(
  mats: Readonly<Record<WeaponMaterialKey, THREE.MeshStandardNodeMaterial>>,
  geos: Set<THREE.BufferGeometry>,
): CachedWeaponBlueprint {
  const poleGeo = trackGeo(geos, 'proptool_stand_pole', new THREE.CylinderGeometry(0.018, 0.02, 0.86, 12));
  const tapeGripGeo = trackGeo(
    geos,
    'proptool_tape_grip',
    new THREE.CylinderGeometry(0.024, 0.024, 0.18, 14),
  );
  const yokeBaseGeo = trackGeo(geos, 'proptool_yoke_base', new THREE.BoxGeometry(0.09, 0.03, 0.04));
  const yokeArmGeo = trackGeo(geos, 'proptool_yoke_arm', new THREE.BoxGeometry(0.012, 0.14, 0.03));
  const lampCanGeo = trackGeo(
    geos,
    'proptool_lamp_can',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.05, 0.0),
        new THREE.Vector2(0.075, 0.03),
        new THREE.Vector2(0.08, 0.16),
        new THREE.Vector2(0.085, 0.17),
        new THREE.Vector2(0.0, 0.17),
      ],
      20,
    ),
  );
  const gelLensGeo = trackGeo(geos, 'proptool_gel_lens', new THREE.CylinderGeometry(0.072, 0.072, 0.005, 20));
  const barnDoorGeo = trackGeo(geos, 'proptool_barn_door', new THREE.BoxGeometry(0.13, 0.07, 0.005));

  const parts: WeaponPartTemplate[] = [
    makePart('stand_pole', poleGeo, mats.steel, [0, 0.33, 0]),
    makePart('gaffer_grip', tapeGripGeo, mats.rubber, [0, 0, 0]),
    makePart('yoke_base', yokeBaseGeo, mats.gunmetal, [0, 0.74, 0]),
    makePart('yoke_arm_left', yokeArmGeo, mats.gunmetal, [-0.045, 0.8, 0]),
    makePart('yoke_arm_right', yokeArmGeo, mats.gunmetal, [0.045, 0.8, 0]),
    makePart('lamp_can', lampCanGeo, mats.polymer, [0, 0.78, 0]),
    makePart('gel_lens', gelLensGeo, mats.emissiveMagenta, [0, 0.952, 0]),
  ];

  const doorAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
  for (let i = 0; i < doorAngles.length; i++) {
    const r = doorAngles[i] as number;
    const ca = Math.cos(r);
    const sa = Math.sin(r);
    parts.push(
      makePart(
        `barn_door_${i}`,
        barnDoorGeo,
        mats.gunmetal,
        [sa * 0.095, 0.99, ca * 0.095],
        [ca * 0.5, r, 0],
      ),
    );
  }

  return {
    weaponClass: 'proptool',
    archetype: WEAPON_MOUNT_META.proptool.archetype,
    parts,
  };
}

/** Lazily builds and returns the shared geometry & material cache for all 5 Sector 01 weapon classes. */
export function getSharedWeaponCache(): SharedWeaponCache {
  if (sharedCache) return sharedCache;
  const materials = createSharedMaterials();
  const geos = new Set<THREE.BufferGeometry>();
  sharedCache = {
    materials,
    blueprints: {
      halberd: buildHalberdBlueprint(materials, geos),
      baton: buildBatonBlueprint(materials, geos),
      shotgun: buildShotgunBlueprint(materials, geos),
      rifle: buildRifleBlueprint(materials, geos),
      proptool: buildProptoolBlueprint(materials, geos),
    },
    uniqueGeometries: geos,
  };
  return sharedCache;
}

function evictSharedWeaponCache(): void {
  if (!sharedCache) return;
  for (const geo of sharedCache.uniqueGeometries) geo.dispose();
  for (const mat of Object.values(sharedCache.materials)) mat.dispose();
  sharedCache = null;
}

/** Acquires a counted reference to the shared weapon cache (pair with `releaseSharedWeaponCache`). */
export function acquireSharedWeaponCache(): SharedWeaponCache {
  const cache = getSharedWeaponCache();
  sharedCacheRefs++;
  return cache;
}

/** Releases one reference and disposes the shared cache once the last live holder releases. */
export function releaseSharedWeaponCache(): void {
  if (sharedCacheRefs > 0) sharedCacheRefs--;
  if (sharedCacheRefs === 0) evictSharedWeaponCache();
}

/** Disposes the shared weapon cache when no live rigs or holders still reference it. */
export function disposeSharedWeaponCache(): void {
  if (sharedCacheRefs > 0) return;
  evictSharedWeaponCache();
}

/** Type guard for the 5 Sector 01 weapon classes. */
export function isSector1WeaponClass(value: unknown): value is WeaponClass {
  return (
    value === 'halberd' ||
    value === 'baton' ||
    value === 'shotgun' ||
    value === 'rifle' ||
    value === 'proptool'
  );
}

/**
 * Pure read-only helper that resolves a `WeaponClass` from a weapon class string, equipped item,
 * or equipment snapshot without mutating the input.
 */
export function readEquippedWeaponClass(
  source: WeaponClass | EquippedWeaponLike | EquipmentSnapshotLike | null | undefined,
): WeaponClass | null {
  if (!source) return null;
  if (typeof source === 'string') {
    return isSector1WeaponClass(source) ? source : null;
  }
  if ('weapon' in source) {
    const wc = source.weapon?.weaponClass;
    return isSector1WeaponClass(wc) ? wc : null;
  }
  if ('weaponClass' in source) {
    return isSector1WeaponClass(source.weaponClass) ? source.weaponClass : null;
  }
  return null;
}

function createSlotGroup(blueprint: CachedWeaponBlueprint): THREE.Group {
  const slot = new THREE.Group();
  slot.name = `weapon_${blueprint.weaponClass}`;
  slot.visible = false;
  slot.userData.weaponClass = blueprint.weaponClass;
  slot.userData.archetype = blueprint.archetype;

  for (const part of blueprint.parts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.name = `${blueprint.weaponClass}_${part.name}`;
    mesh.position.set(part.position[0], part.position[1], part.position[2]);
    mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
    mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    slot.add(mesh);
  }

  return slot;
}

/** Creates a pre-mounted 5-weapon rig backed by the ref-counted shared geometry & material cache. */
export function createWeaponMountRig(parent?: THREE.Object3D): WeaponMountRig {
  const cache = acquireSharedWeaponCache();

  const group = new THREE.Group();
  group.name = 'k04_weapon_mounts';
  if (parent) parent.add(group);

  const slots: Record<WeaponClass, THREE.Group> = {
    halberd: createSlotGroup(cache.blueprints.halberd),
    baton: createSlotGroup(cache.blueprints.baton),
    shotgun: createSlotGroup(cache.blueprints.shotgun),
    rifle: createSlotGroup(cache.blueprints.rifle),
    proptool: createSlotGroup(cache.blueprints.proptool),
  };

  group.add(slots.halberd, slots.baton, slots.shotgun, slots.rifle, slots.proptool);

  let activeWeapon: WeaponClass | null = null;
  let disposed = false;

  return {
    group,
    slots,
    syncWeapon(weaponClass) {
      if (disposed) return;
      const next = isSector1WeaponClass(weaponClass) ? weaponClass : null;
      if (next === activeWeapon) return;
      if (activeWeapon !== null) slots[activeWeapon].visible = false;
      if (next !== null) slots[next].visible = true;
      activeWeapon = next;
    },
    currentWeapon() {
      return activeWeapon;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      activeWeapon = null;
      slots.halberd.visible = false;
      slots.baton.visible = false;
      slots.shotgun.visible = false;
      slots.rifle.visible = false;
      slots.proptool.visible = false;
      group.clear();
      group.removeFromParent();
      releaseSharedWeaponCache();
    },
  };
}
