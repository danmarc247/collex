/** The basic shapes and which of them each person is made of. */
import * as THREE from 'three/webgpu';
import type { HubCrewId } from '../../../../sim/npc/crewCast';
import type { PartPlacement, PbrPartStyle } from './bake';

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

const ACCENT_STYLES: Readonly<Record<HubCrewId, PbrPartStyle>> = {
  pell: { color: 0x2b1d0d, emissive: 0xffb347, emissiveIntensity: 1.35, roughness: 0.24, metalness: 0.2 },
  solis: { color: 0x081a1c, emissive: 0x18e0d0, emissiveIntensity: 1.65, roughness: 0.14, metalness: 0.2 },
  kroll: { color: 0x130b24, emissive: 0x7a3cff, emissiveIntensity: 1.7, roughness: 0.16, metalness: 0.18 },
  sump_sweeper: {
    color: 0x11252a,
    emissive: 0x3a94a3,
    emissiveIntensity: 0.95,
    roughness: 0.28,
    metalness: 0.2,
  },
  offshift_runner: {
    color: 0x24180c,
    emissive: 0xc88f46,
    emissiveIntensity: 1.05,
    roughness: 0.22,
    metalness: 0.15,
  },
  crate_courier: {
    color: 0xd0861c,
    emissive: 0xd0861c,
    emissiveIntensity: 0.45,
    roughness: 0.38,
    metalness: 0.32,
  },
};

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

export function createPrimitiveTemplates(): PrimitiveTemplates {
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

export function buildRolePartLists(
  id: HubCrewId,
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

  const accentStyle = ACCENT_STYLES[id];
  const styledAccent: PartPlacement[] = accent.map((part) => ({ ...part, style: accentStyle }));
  return { opaque, accent: styledAccent };
}
