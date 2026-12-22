/**
 * Floor guide of the tutorial (`zone0_prologue`), drawn along the way `prologueRoute()` gives:
 *  - cyan chevrons that point along each leg, round both corners,
 *  - bands across the floor where the steps happen (dash, combat, exit),
 *  - an upright cyan ring at the exit gate.
 *
 * At most 3 draw calls, no textures. Purely visual; never mutates simulation state.
 */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../sim/level';
import {
  PROLOGUE_ZONE_ID,
  prologueDropPoint,
  prologuePlaces,
  prologueRoute,
} from '../../../sim/level/prologueCorridor';

export const PROLOGUE_MARKERS_GROUP_NAME = 'prologue_corridor_markers';
export const PROLOGUE_CHEVRONS_MESH_NAME = 'prologue_floor_chevrons';
export const PROLOGUE_THRESHOLDS_MESH_NAME = 'prologue_beat_thresholds';
export const PROLOGUE_EXIT_BEACON_MESH_NAME = 'prologue_exit_beacon';

const CYAN_HEX = 0x18e0d0;
const FLOOR_Y = 0.018;
const EXIT_BEACON_RADIUS = 1.18;
const EXIT_BEACON_TUBE = 0.065;
const EXIT_BEACON_Y = 1.38;
/** Metres between chevrons, and from a chevron to a corner or a band. */
const CHEVRON_SPACING = 2.4;
const CHEVRON_MARGIN = 1.2;
/** Metres before the drop, southwards, where the encounter bay begins. */
const FIGHT_REACH = 4.5;
const BAND_THICKNESS = 0.24;
const BAND_SPAN = 4;

interface Marker {
  readonly x: number;
  readonly z: number;
  /** Turn round the vertical axis; 0 points east. */
  readonly yaw: number;
}

/** Chevrons on every leg of the way, except where the fight happens. */
export function prologueChevrons(): Marker[] {
  const route = prologueRoute();
  const drop = prologueDropPoint();
  const out: Marker[] = [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1] as { x: number; z: number };
    const b = route[i] as { x: number; z: number };
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.floor((length - 2 * CHEVRON_MARGIN) / CHEVRON_SPACING) + 1;
    const first = (length - (count - 1) * CHEVRON_SPACING) / 2;
    for (let k = 0; k < count; k++) {
      const t = (first + k * CHEVRON_SPACING) / length;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (z > drop.z - FIGHT_REACH && x < drop.x) continue;
      out.push({ x, z, yaw: -Math.atan2(b.z - a.z, b.x - a.x) });
    }
  }
  return out;
}

/** Bands across the way where the steps dash, combat and exit happen. */
export function prologueBands(): Marker[] {
  const { dash, combat, exit } = prologuePlaces();
  return [dash, combat, exit].map(({ x, z, turned }) => ({ x, z, yaw: turned ? -Math.PI / 2 : 0 }));
}

export interface PrologueMarkersPart {
  readonly group: THREE.Group;
  readonly chevrons: THREE.InstancedMesh;
  readonly thresholds: THREE.InstancedMesh;
  readonly exitBeacon: THREE.Mesh;
  readonly drawCallCount: number;
  update(time: number, reducedMotion: boolean): void;
  dispose(): void;
}

export function isPrologueCorridorLevel(level: Level): boolean {
  return level.zoneId === PROLOGUE_ZONE_ID;
}

/** Builds a flat XZ-plane east-pointing (`+X`) V-chevron with `+Y` upward normals. */
function buildChevronGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  // 6 vertices in XZ plane:
  // 0: tipOuter (+X apex), 1: tipInner (+X inner notch),
  // 2: northOuter (-Z), 3: northInner (-Z),
  // 4: southOuter (+Z), 5: southInner (+Z)
  const positions = new Float32Array([
    0.34, 0, 0.0, 0.12, 0, 0.0, -0.2, 0, -0.44, -0.36, 0, -0.32, -0.2, 0, 0.44, -0.36, 0, 0.32,
  ]);
  const normals = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
  // Winding verified for +Y normals:
  // North wing: (0, 2, 3), (0, 3, 1); South wing: (0, 1, 5), (0, 5, 4)
  const indices = new Uint16Array([0, 2, 3, 0, 3, 1, 0, 1, 5, 0, 5, 4]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

/** Builds a unit 1×1 XZ-plane band with `+Y` upward normals for instanced threshold strips. */
function buildThresholdGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingSphere();
  return geo;
}

/** Builds a vertical YZ-plane portal ring facing west-to-east along the corridor. */
function buildExitBeaconGeometry(): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(EXIT_BEACON_RADIUS, EXIT_BEACON_TUBE, 12, 40);
  geo.rotateY(Math.PI / 2);
  geo.computeBoundingSphere();
  return geo;
}

export function createPrologueMarkers(parent: THREE.Group, level: Level): PrologueMarkersPart {
  const group = new THREE.Group();
  group.name = PROLOGUE_MARKERS_GROUP_NAME;

  const chevronMarkers = prologueChevrons();
  const bands = prologueBands();
  const chevronGeo = buildChevronGeometry();
  const chevronMat = new THREE.MeshStandardNodeMaterial({
    color: CYAN_HEX,
    emissive: CYAN_HEX,
    emissiveIntensity: 0.9,
    roughness: 0.4,
    metalness: 0.1,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  chevronMat.name = 'prologue-chevron-mat';

  const chevrons = new THREE.InstancedMesh(chevronGeo, chevronMat, chevronMarkers.length);
  chevrons.name = PROLOGUE_CHEVRONS_MESH_NAME;
  chevrons.castShadow = false;
  chevrons.receiveShadow = false;

  const matrix = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);

  const place = (mesh: THREE.InstancedMesh, markers: readonly Marker[]) => {
    markers.forEach((m, i) => {
      pos.set(m.x, FLOOR_Y, m.z);
      quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, m.yaw);
      mesh.setMatrixAt(i, matrix.compose(pos, quat, scale));
    });
  };
  place(chevrons, chevronMarkers);
  chevrons.instanceMatrix.needsUpdate = true;
  chevrons.computeBoundingSphere();
  chevrons.updateMatrix();
  chevrons.matrixAutoUpdate = false;

  const thresholdGeo = buildThresholdGeometry();
  const thresholdMat = new THREE.MeshStandardNodeMaterial({
    color: CYAN_HEX,
    emissive: CYAN_HEX,
    emissiveIntensity: 0.72,
    roughness: 0.45,
    metalness: 0.1,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  thresholdMat.name = 'prologue-threshold-mat';

  const thresholds = new THREE.InstancedMesh(thresholdGeo, thresholdMat, bands.length);
  thresholds.name = PROLOGUE_THRESHOLDS_MESH_NAME;
  thresholds.castShadow = false;
  thresholds.receiveShadow = false;

  scale.set(BAND_THICKNESS, 1, BAND_SPAN);
  place(thresholds, bands);
  thresholds.instanceMatrix.needsUpdate = true;
  thresholds.computeBoundingSphere();
  const exitBeaconGeo = buildExitBeaconGeometry();
  const exitBeaconMat = new THREE.MeshStandardNodeMaterial({
    color: CYAN_HEX,
    emissive: CYAN_HEX,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.2,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  exitBeaconMat.name = 'prologue-exit-beacon-mat';

  const exitBeacon = new THREE.Mesh(exitBeaconGeo, exitBeaconMat);
  exitBeacon.name = PROLOGUE_EXIT_BEACON_MESH_NAME;
  exitBeacon.position.set(level.exit.x, EXIT_BEACON_Y, level.exit.z);
  exitBeacon.castShadow = false;
  exitBeacon.receiveShadow = false;
  exitBeacon.updateMatrix();
  exitBeacon.matrixAutoUpdate = false;

  // Parent under `thresholds` (identity transform) to keep top-level group children compact while staying inside `group`.
  thresholds.add(exitBeacon);
  thresholds.updateMatrix();
  thresholds.matrixAutoUpdate = false;

  group.add(chevrons, thresholds);
  group.updateMatrix();
  group.matrixAutoUpdate = false;
  parent.add(group);

  let disposed = false;

  return {
    group,
    chevrons,
    thresholds,
    exitBeacon,
    drawCallCount: 3,
    update(time: number, reducedMotion: boolean) {
      if (disposed) return;
      if (reducedMotion) {
        chevronMat.emissiveIntensity = 0.9;
        thresholdMat.emissiveIntensity = 0.72;
        exitBeaconMat.emissiveIntensity = 1.45;
        exitBeaconMat.opacity = 0.86;
        return;
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.1);
      chevronMat.emissiveIntensity = 0.78 + pulse * 0.28;
      thresholdMat.emissiveIntensity = 0.62 + pulse * 0.2;
      const beaconPulse = 0.5 + 0.5 * Math.sin(time * 2.8);
      exitBeaconMat.emissiveIntensity = 1.15 + beaconPulse * 0.75;
      exitBeaconMat.opacity = 0.76 + beaconPulse * 0.18;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      exitBeacon.removeFromParent();
      group.removeFromParent();
      chevrons.dispose();
      thresholds.dispose();
      chevronGeo.dispose();
      thresholdGeo.dispose();
      exitBeaconGeo.dispose();
      chevronMat.dispose();
      thresholdMat.dispose();
      exitBeaconMat.dispose();
    },
  };
}
