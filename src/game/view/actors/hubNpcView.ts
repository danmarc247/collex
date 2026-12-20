/**
 * Outpost-04 (`projection_sanctuary`) Living NPC & Debrief Beacon 3D View
 * (`src/game/view/actors/hubNpcView.ts`).
 *
 * Pre-allocates distinct hard sci-fi operator silhouettes for the Named Hub Triad
 * (`pell`, `solis`, `kroll`) and the 3 Ambient Outpost Crew (`sump_sweeper`,
 * `offshift_runner`, `crate_courier`), backed by shared cached merged `BufferGeometry`
 * and `MeshStandardNodeMaterial` instances (`three/webgpu` + `three/tsl` +
 * `three/addons/utils/BufferGeometryUtils.js`, `?forceWebGL=1` safe).
 *
 * Draw-call budget:
 *  - Each ambient NPC renders in 2 meshes (1 merged opaque silhouette with `castShadow = true`,
 *    1 merged emissive accent with `castShadow = false`) -> 3 total draw calls incl. shadow pass.
 *  - Each triad NPC adds 1 merged `!` debrief beacon (`castShadow = false`) -> <= 4 total draw calls.
 *
 * Projects read-only `HubRoutinesSnapshot` and `DebriefBeaconsSnapshot` state into:
 *  - Smooth position and shortest-arc facing orientation per NPC
 *  - Subtle state-driven locomotion / idle breathing motion
 *  - Diegetic pulsing overhead `!` beacon diamonds above `pell` / `solis` / `kroll`
 *    whenever `debriefsSnap` reports unread operator debrief dialogue
 *
 * Zero per-frame mesh, geometry, material, or scene-graph allocations during `sync()`.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute } from 'three/tsl';
import type { Node } from 'three/webgpu';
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
  | 'silhouette'
  | 'pellAccent'
  | 'solisOptic'
  | 'krollOptic'
  | 'sweeperAccent'
  | 'runnerOptic'
  | 'courierHazard';

export interface SharedHubNpcCache {
  readonly materials: Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>>;
  readonly geometries: {
    readonly silhouettes: Readonly<Record<HubRoutineNpcId, THREE.BufferGeometry>>;
    readonly accents: Readonly<Record<HubRoutineNpcId, THREE.BufferGeometry>>;
    readonly beacon: THREE.BufferGeometry;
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

interface PbrPartStyle {
  readonly color: number;
  readonly roughness: number;
  readonly metalness: number;
}

interface PartPlacement {
  readonly geo: THREE.BufferGeometry;
  readonly position: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
  readonly style?: PbrPartStyle;
}

const PBR_STYLES = {
  darkJoint: { color: 0x0e1116, roughness: 0.78, metalness: 0.22 },
  bootSole: { color: 0x15181f, roughness: 0.72, metalness: 0.34 },
  pellSuit: { color: 0x262a32, roughness: 0.56, metalness: 0.28 },
  pellTrim: { color: 0x4b5362, roughness: 0.36, metalness: 0.66 },
  solisSuit: { color: 0x2e343e, roughness: 0.48, metalness: 0.3 },
  solisCoat: { color: 0x8f98a6, roughness: 0.42, metalness: 0.22 },
  krollSuit: { color: 0x191b22, roughness: 0.54, metalness: 0.26 },
  krollTrim: { color: 0x343846, roughness: 0.34, metalness: 0.62 },
  sweeperSuit: { color: 0x242930, roughness: 0.64, metalness: 0.18 },
  sweeperTank: { color: 0x3b424d, roughness: 0.42, metalness: 0.58 },
  runnerSuit: { color: 0x1d2026, roughness: 0.58, metalness: 0.16 },
  runnerTrim: { color: 0x404652, roughness: 0.4, metalness: 0.45 },
  courierSuit: { color: 0x282b31, roughness: 0.6, metalness: 0.24 },
  courierBrace: { color: 0x525761, roughness: 0.34, metalness: 0.72 },
  courierCrate: { color: 0x363b42, roughness: 0.48, metalness: 0.54 },
} as const satisfies Record<string, PbrPartStyle>;

const tmpPos = new THREE.Vector3();
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const tmpMatrix = new THREE.Matrix4();
const tmpColor = new THREE.Color();

let sharedCache: SharedHubNpcCache | null = null;

function trackGeo<T extends THREE.BufferGeometry>(set: Set<THREE.BufferGeometry>, name: string, geo: T): T {
  geo.name = name;
  set.add(geo);
  return geo;
}

function createSilhouetteMaterial(): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'hub_npc_mat_silhouette';
  const vc = attribute('color', 'vec3') as unknown as Node<'vec3'>;
  const pbr = attribute('pbr', 'vec2') as unknown as Node<'vec2'>;
  mat.colorNode = vc;
  mat.roughnessNode = pbr.x as unknown as Node<'float'>;
  mat.metalnessNode = pbr.y as unknown as Node<'float'>;
  return mat;
}

function createSharedMaterials(): Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>> {
  const mat = (
    key: Exclude<HubNpcSharedMaterialKey, 'silhouette'>,
    params: ConstructorParameters<typeof THREE.MeshStandardNodeMaterial>[0],
  ): THREE.MeshStandardNodeMaterial => {
    const m = new THREE.MeshStandardNodeMaterial(params);
    m.name = `hub_npc_mat_${key}`;
    return m;
  };

  return {
    silhouette: createSilhouetteMaterial(),
    pellAccent: mat('pellAccent', {
      color: 0x2b1d0d,
      emissive: 0xffb347,
      emissiveIntensity: 1.35,
      roughness: 0.24,
      metalness: 0.2,
    }),
    solisOptic: mat('solisOptic', {
      color: 0x081a1c,
      emissive: 0x18e0d0,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.2,
    }),
    krollOptic: mat('krollOptic', {
      color: 0x130b24,
      emissive: 0x7a3cff,
      emissiveIntensity: 1.7,
      roughness: 0.16,
      metalness: 0.18,
    }),
    sweeperAccent: mat('sweeperAccent', {
      color: 0x11252a,
      emissive: 0x3a94a3,
      emissiveIntensity: 0.95,
      roughness: 0.28,
      metalness: 0.2,
    }),
    runnerOptic: mat('runnerOptic', {
      color: 0x24180c,
      emissive: 0xc88f46,
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.15,
    }),
    courierHazard: mat('courierHazard', {
      color: 0xd0861c,
      emissive: 0xd0861c,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.32,
    }),
  };
}

function bakePartGeometry(part: PartPlacement): THREE.BufferGeometry {
  const geo = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
  const rot = part.rotation ?? [0, 0, 0];
  const scale = part.scale ?? [1, 1, 1];
  tmpPos.set(part.position[0], part.position[1], part.position[2]);
  tmpEuler.set(rot[0], rot[1], rot[2]);
  tmpQuat.setFromEuler(tmpEuler);
  tmpScale.set(scale[0], scale[1], scale[2]);
  tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
  geo.applyMatrix4(tmpMatrix);

  if (part.style) {
    const count = geo.attributes.position?.count ?? 0;
    const colors = new Float32Array(count * 3);
    const pbr = new Float32Array(count * 2);
    tmpColor.setHex(part.style.color);
    for (let i = 0; i < count; i++) {
      const cIdx = i * 3;
      colors[cIdx] = tmpColor.r;
      colors[cIdx + 1] = tmpColor.g;
      colors[cIdx + 2] = tmpColor.b;
      const pIdx = i * 2;
      pbr[pIdx] = part.style.roughness;
      pbr[pIdx + 1] = part.style.metalness;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('pbr', new THREE.BufferAttribute(pbr, 2));
  }

  return geo;
}

function mergeBakedParts(parts: readonly PartPlacement[], label: string): THREE.BufferGeometry {
  const baked = parts.map(bakePartGeometry);
  try {
    const merged = mergeGeometries(baked, false);
    if (!merged) {
      throw new Error(`hubNpcView: mergeGeometries failed for ${label}`);
    }
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  } finally {
    for (const g of baked) {
      g.dispose();
    }
  }
}

interface PrimitiveTemplates {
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
}

function createPrimitiveTemplates(): PrimitiveTemplates {
  return {
    boot: new THREE.BoxGeometry(0.12, 0.11, 0.22),
    leg: new THREE.CylinderGeometry(0.068, 0.056, 0.64, 8),
    pelvis: new THREE.BoxGeometry(0.3, 0.14, 0.2),
    torso: new THREE.CylinderGeometry(0.175, 0.145, 0.52, 8),
    arm: new THREE.CylinderGeometry(0.054, 0.044, 0.5, 6),
    head: new THREE.OctahedronGeometry(0.15, 1),
    visorWide: new THREE.BoxGeometry(0.22, 0.055, 0.09),
    visorSlit: new THREE.BoxGeometry(0.18, 0.036, 0.085),
    pellChestRig: new THREE.BoxGeometry(0.4, 0.32, 0.26),
    pellPauldron: new THREE.BoxGeometry(0.19, 0.16, 0.24),
    pellCargoPack: new THREE.BoxGeometry(0.32, 0.38, 0.18),
    hipCanister: new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8),
    solisCoatFlap: new THREE.BoxGeometry(0.32, 0.36, 0.06),
    solisCollar: new THREE.CylinderGeometry(0.18, 0.22, 0.1, 8),
    solisMonocle: new THREE.CylinderGeometry(0.042, 0.042, 0.08, 8),
    solisPrismMast: new THREE.CylinderGeometry(0.025, 0.032, 0.34, 6),
    krollHood: new THREE.ConeGeometry(0.21, 0.3, 6),
    krollChestSlate: new THREE.BoxGeometry(0.26, 0.22, 0.08),
    krollAntenna: new THREE.CylinderGeometry(0.012, 0.018, 0.44, 6),
    sweeperTank: new THREE.CylinderGeometry(0.11, 0.11, 0.42, 10),
    sweeperShoulder: new THREE.BoxGeometry(0.14, 0.1, 0.18),
    sweeperPole: new THREE.CylinderGeometry(0.018, 0.018, 1.32, 6),
    sweeperHead: new THREE.BoxGeometry(0.36, 0.06, 0.11),
    runnerCollar: new THREE.CylinderGeometry(0.14, 0.17, 0.08, 8),
    runnerFin: new THREE.BoxGeometry(0.08, 0.16, 0.18),
    runnerKnee: new THREE.BoxGeometry(0.09, 0.11, 0.11),
    runnerSatchel: new THREE.BoxGeometry(0.2, 0.24, 0.1),
    courierSpine: new THREE.BoxGeometry(0.16, 0.48, 0.14),
    courierYoke: new THREE.BoxGeometry(0.48, 0.09, 0.18),
    courierCrate: new THREE.BoxGeometry(0.34, 0.24, 0.26),
    beaconStem: new THREE.OctahedronGeometry(0.11, 0),
    beaconDot: new THREE.OctahedronGeometry(0.06, 0),
    beaconHalo: new THREE.RingGeometry(0.17, 0.21, 4),
  };
}

function buildRolePartLists(
  id: HubRoutineNpcId,
  t: PrimitiveTemplates,
): { opaque: PartPlacement[]; accent: PartPlacement[] } {
  const suitStyle =
    id === 'pell'
      ? PBR_STYLES.pellSuit
      : id === 'solis'
        ? PBR_STYLES.solisSuit
        : id === 'kroll'
          ? PBR_STYLES.krollSuit
          : id === 'sump_sweeper'
            ? PBR_STYLES.sweeperSuit
            : id === 'offshift_runner'
              ? PBR_STYLES.runnerSuit
              : PBR_STYLES.courierSuit;

  const trimStyle =
    id === 'pell'
      ? PBR_STYLES.pellTrim
      : id === 'solis'
        ? PBR_STYLES.solisCoat
        : id === 'kroll'
          ? PBR_STYLES.krollTrim
          : id === 'sump_sweeper'
            ? PBR_STYLES.sweeperTank
            : id === 'offshift_runner'
              ? PBR_STYLES.runnerTrim
              : PBR_STYLES.courierBrace;

  const opaque: PartPlacement[] = [
    { geo: t.boot, position: [-0.11, 0.055, 0.02], style: PBR_STYLES.bootSole },
    { geo: t.boot, position: [0.11, 0.055, 0.02], style: PBR_STYLES.bootSole },
    { geo: t.leg, position: [-0.11, 0.42, 0], style: PBR_STYLES.darkJoint },
    { geo: t.leg, position: [0.11, 0.42, 0], style: PBR_STYLES.darkJoint },
    { geo: t.pelvis, position: [0, 0.79, 0], style: trimStyle },
    { geo: t.torso, position: [0, 1.11, 0], style: suitStyle },
    { geo: t.head, position: [0, 1.56, 0], style: trimStyle },
  ];

  if (id === 'crate_courier') {
    opaque.push(
      { geo: t.arm, position: [-0.26, 1.1, 0.14], rotation: [-0.95, 0, 0.08], style: PBR_STYLES.darkJoint },
      { geo: t.arm, position: [0.26, 1.1, 0.14], rotation: [-0.95, 0, -0.08], style: PBR_STYLES.darkJoint },
    );
  } else if (id === 'sump_sweeper') {
    opaque.push(
      { geo: t.arm, position: [-0.26, 1.09, 0.03], rotation: [-0.2, 0, 0.08], style: PBR_STYLES.darkJoint },
      { geo: t.arm, position: [0.26, 1.08, 0.12], rotation: [-0.75, 0, -0.1], style: PBR_STYLES.darkJoint },
    );
  } else {
    opaque.push(
      { geo: t.arm, position: [-0.26, 1.09, 0], rotation: [0, 0, 0.09], style: PBR_STYLES.darkJoint },
      { geo: t.arm, position: [0.26, 1.09, 0], rotation: [0, 0, -0.09], style: PBR_STYLES.darkJoint },
    );
  }

  const accent: PartPlacement[] = [];

  switch (id) {
    case 'pell': {
      opaque.push(
        { geo: t.pellChestRig, position: [0, 1.16, 0.04], style: PBR_STYLES.pellTrim },
        {
          geo: t.pellPauldron,
          position: [-0.28, 1.35, 0],
          rotation: [0, 0, 0.14],
          style: PBR_STYLES.pellTrim,
        },
        {
          geo: t.pellPauldron,
          position: [0.28, 1.35, 0],
          rotation: [0, 0, -0.14],
          style: PBR_STYLES.pellTrim,
        },
        { geo: t.pellCargoPack, position: [0, 1.15, -0.18], style: PBR_STYLES.pellSuit },
        { geo: t.hipCanister, position: [0.2, 0.78, 0.04], style: PBR_STYLES.pellTrim },
      );
      accent.push(
        { geo: t.visorWide, position: [0, 1.56, 0.12] },
        { geo: t.visorSlit, position: [0, 1.21, 0.18], scale: [1.2, 0.9, 0.4] },
        { geo: t.hipCanister, position: [-0.2, 0.78, 0.04] },
      );
      break;
    }
    case 'solis': {
      opaque.push(
        { geo: t.solisCollar, position: [0, 1.39, 0], style: PBR_STYLES.solisCoat },
        {
          geo: t.solisCoatFlap,
          position: [0, 0.68, -0.13],
          rotation: [0.08, 0, 0],
          style: PBR_STYLES.solisCoat,
        },
        {
          geo: t.solisPrismMast,
          position: [-0.14, 1.54, -0.14],
          rotation: [0, 0, 0.08],
          style: PBR_STYLES.solisCoat,
        },
      );
      accent.push(
        { geo: t.visorSlit, position: [0, 1.56, 0.12] },
        { geo: t.solisMonocle, position: [0.075, 1.59, 0.14], rotation: [Math.PI / 2, 0, 0] },
        { geo: t.beaconDot, position: [-0.15, 1.74, -0.14], scale: [0.85, 0.85, 0.85] },
      );
      break;
    }
    case 'kroll': {
      opaque.push(
        {
          geo: t.krollHood,
          position: [0, 1.66, -0.02],
          rotation: [-0.14, 0, 0],
          style: PBR_STYLES.krollSuit,
        },
        { geo: t.krollChestSlate, position: [0, 1.15, 0.13], style: PBR_STYLES.krollTrim },
        {
          geo: t.krollAntenna,
          position: [-0.12, 1.56, -0.16],
          rotation: [-0.1, 0, 0.08],
          style: PBR_STYLES.krollTrim,
        },
        {
          geo: t.krollAntenna,
          position: [0.12, 1.56, -0.16],
          rotation: [-0.1, 0, -0.08],
          style: PBR_STYLES.krollTrim,
        },
      );
      accent.push(
        { geo: t.visorSlit, position: [0, 1.55, 0.12], scale: [0.9, 1, 1] },
        { geo: t.visorSlit, position: [0, 1.15, 0.175], scale: [0.9, 1.5, 0.25] },
      );
      break;
    }
    case 'sump_sweeper': {
      opaque.push(
        { geo: t.sweeperTank, position: [0, 1.16, -0.18], style: PBR_STYLES.sweeperTank },
        { geo: t.sweeperShoulder, position: [0.25, 1.32, 0], style: PBR_STYLES.sweeperTank },
        {
          geo: t.sweeperPole,
          position: [0.26, 0.68, 0.34],
          rotation: [0.42, 0, -0.1],
          style: PBR_STYLES.sweeperTank,
        },
      );
      accent.push(
        { geo: t.visorSlit, position: [0, 1.55, 0.12], scale: [0.85, 0.9, 1] },
        { geo: t.sweeperShoulder, position: [-0.25, 1.32, 0] },
        { geo: t.sweeperHead, position: [0.29, 0.06, 0.62], rotation: [0, 0.15, 0] },
      );
      break;
    }
    case 'offshift_runner': {
      opaque.push(
        { geo: t.runnerCollar, position: [0, 1.39, 0.01], style: PBR_STYLES.runnerTrim },
        {
          geo: t.runnerFin,
          position: [-0.22, 1.32, -0.04],
          rotation: [0, 0, 0.24],
          style: PBR_STYLES.runnerTrim,
        },
        {
          geo: t.runnerFin,
          position: [0.22, 1.32, -0.04],
          rotation: [0, 0, -0.24],
          style: PBR_STYLES.runnerTrim,
        },
        { geo: t.runnerKnee, position: [-0.11, 0.44, 0.06], style: PBR_STYLES.runnerTrim },
        { geo: t.runnerKnee, position: [0.11, 0.44, 0.06], style: PBR_STYLES.runnerTrim },
      );
      accent.push(
        { geo: t.visorSlit, position: [0, 1.56, 0.12], scale: [0.85, 0.85, 1] },
        { geo: t.runnerSatchel, position: [-0.17, 0.86, -0.1], rotation: [0, 0, 0.1] },
      );
      break;
    }
    case 'crate_courier': {
      opaque.push(
        { geo: t.courierSpine, position: [0, 1.15, -0.17], style: PBR_STYLES.courierBrace },
        { geo: t.courierCrate, position: [0, 0.98, 0.31], style: PBR_STYLES.courierCrate },
      );
      accent.push(
        { geo: t.visorWide, position: [0, 1.56, 0.12], scale: [0.95, 0.9, 1] },
        { geo: t.courierYoke, position: [0, 1.38, -0.06] },
        { geo: t.visorSlit, position: [0, 0.98, 0.445], scale: [1.6, 1.1, 0.2] },
      );
      break;
    }
  }

  return { opaque, accent };
}

/**
 * Returns the lazily initialized shared geometry and `MeshStandardNodeMaterial` cache
 * used across all Outpost-04 Living NPC rigs.
 */
export function getSharedHubNpcCache(): SharedHubNpcCache {
  if (sharedCache) return sharedCache;

  const uniqueGeometries = new Set<THREE.BufferGeometry>();
  const materials = createSharedMaterials();
  const templates = createPrimitiveTemplates();

  const silhouettes = {} as Record<HubRoutineNpcId, THREE.BufferGeometry>;
  const accents = {} as Record<HubRoutineNpcId, THREE.BufferGeometry>;

  let beacon: THREE.BufferGeometry;
  try {
    for (const id of HUB_ROUTINE_NPC_IDS) {
      const { opaque, accent } = buildRolePartLists(id, templates);
      silhouettes[id] = trackGeo(
        uniqueGeometries,
        `hub_npc_silhouette_geo_${id}`,
        mergeBakedParts(opaque, `${id}_silhouette`),
      );
      accents[id] = trackGeo(
        uniqueGeometries,
        `hub_npc_accent_geo_${id}`,
        mergeBakedParts(accent, `${id}_accent`),
      );
    }

    beacon = trackGeo(
      uniqueGeometries,
      'hub_npc_beacon_geo',
      mergeBakedParts(
        [
          { geo: templates.beaconStem, position: [0, 0.1, 0], scale: [0.72, 1.85, 0.72] },
          { geo: templates.beaconDot, position: [0, -0.2, 0] },
          { geo: templates.beaconHalo, position: [0, -0.02, 0], rotation: [Math.PI / 2, Math.PI / 4, 0] },
        ],
        'hub_beacon',
      ),
    );
  } finally {
    for (const templateGeo of Object.values(templates)) {
      (templateGeo as THREE.BufferGeometry).dispose();
    }
  }

  sharedCache = {
    materials,
    geometries: {
      silhouettes,
      accents,
      beacon,
    },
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
  castShadow: boolean,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  return mesh;
}

function accentMaterialFor(
  id: HubRoutineNpcId,
  mats: Readonly<Record<HubNpcSharedMaterialKey, THREE.MeshStandardNodeMaterial>>,
): THREE.MeshStandardNodeMaterial {
  switch (id) {
    case 'pell':
      return mats.pellAccent;
    case 'solis':
      return mats.solisOptic;
    case 'kroll':
      return mats.krollOptic;
    case 'sump_sweeper':
      return mats.sweeperAccent;
    case 'offshift_runner':
      return mats.runnerOptic;
    case 'crate_courier':
      return mats.courierHazard;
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

  const silhouetteMesh = makeMesh(
    `${id}_silhouette`,
    cache.geometries.silhouettes[id],
    cache.materials.silhouette,
    true,
  );
  bodyGroup.add(silhouetteMesh);

  const equipmentGroup = new THREE.Group();
  equipmentGroup.name = `hub_npc_equipment_${id}`;
  const accentMesh = makeMesh(
    `${id}_accent`,
    cache.geometries.accents[id],
    accentMaterialFor(id, cache.materials),
    false,
  );
  equipmentGroup.add(accentMesh);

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

    const beaconMesh = makeMesh(`hub_npc_beacon_mesh_${id}`, cache.geometries.beacon, beaconMat, false);
    beaconDiamond = beaconMesh;
    beaconDot = beaconMesh;

    beaconGroup.add(beaconMesh);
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
