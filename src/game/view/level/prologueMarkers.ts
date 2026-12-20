/**
 * Diegetic floor guide chevrons & beat threshold bands for the dedicated Zone 0
 * Prologue Corridor (`45×16` west-to-east `corroded_noir` corridor).
 *
 * Uses two static `InstancedMesh`es (<= 2 draw calls total, zero textures):
 *  - East-pointing `#18E0D0` cyan floor chevrons along the central lane (`row = 7`)
 *    guiding MOVE -> DASH -> COMBAT -> OUTPOST-04 EXIT.
 *  - Subtle transverse floor threshold bands marking the Dash bay (~13m east),
 *    Combat bay (~22m east), and East Exit Gate (~38m east).
 *
 * Purely visual; never mutates simulation state.
 */
import * as THREE from 'three/webgpu';
import { hexToWorld } from '../../../sim/hex';
import type { Level } from '../../../sim/level/schema';

export const PROLOGUE_MARKERS_GROUP_NAME = 'prologue_corridor_markers';
export const PROLOGUE_CHEVRONS_MESH_NAME = 'prologue_floor_chevrons';
export const PROLOGUE_THRESHOLDS_MESH_NAME = 'prologue_beat_thresholds';

const CYAN_HEX = 0x18e0d0;
const FLOOR_Y = 0.018;
const CORRIDOR_CENTER_ROW = 7;

/** Grid columns along `row = 7` where east-pointing floor chevrons sit. */
const CHEVRON_COLS: readonly number[] = [
  // Beat 1 -> 2: West Spawn Bay -> Dash Threshold
  6.5, 9.0, 11.5, 14.0,
  // Beat 2 -> 3: Dash Threshold -> Encounter Bay
  19.5, 22.0,
  // Beat 3 -> 4: Encounter Bay -> East Transit & Exit Gate
  32.5, 35.0, 37.5,
];

interface BeatThresholdSpec {
  readonly id: 'dash' | 'combat' | 'exit';
  readonly col: number;
  readonly spanZ: number;
  readonly thicknessX: number;
}

/** Transverse beat threshold bands at ~13m (Dash), ~22m (Combat), and ~38m (Exit) east of spawn. */
const BEAT_THRESHOLDS: readonly BeatThresholdSpec[] = [
  { id: 'dash', col: 16.5, spanZ: 3.6, thicknessX: 0.24 },
  { id: 'combat', col: 24.5, spanZ: 4.4, thicknessX: 0.24 },
  { id: 'exit', col: 39.4, spanZ: 3.6, thicknessX: 0.26 },
];

export interface PrologueMarkersPart {
  readonly group: THREE.Group;
  readonly chevrons: THREE.InstancedMesh;
  readonly thresholds: THREE.InstancedMesh;
  readonly drawCallCount: number;
  update(time: number, reducedMotion: boolean): void;
  dispose(): void;
}

/**
 * Matches the dedicated Zone 0 Prologue Corridor (`45×16` west-to-east `tenement` /
 * `corroded_noir` corridor with exactly 3 enemy spawns).
 */
export function isPrologueCorridorLevel(level: Level): boolean {
  return level.w === 45 && level.h === 16 && level.theme === 'tenement' && level.spawns.length === 3;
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

function fractionalColToWorld(col: number, row: number): { x: number; z: number } {
  const baseCol = Math.floor(col);
  const frac = col - baseCol;
  const a = hexToWorld(baseCol, row);
  if (frac === 0) return a;
  const b = hexToWorld(baseCol + 1, row);
  return { x: a.x + (b.x - a.x) * frac, z: a.z };
}

export function createPrologueMarkers(parent: THREE.Group, _level: Level): PrologueMarkersPart {
  const group = new THREE.Group();
  group.name = PROLOGUE_MARKERS_GROUP_NAME;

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

  const chevrons = new THREE.InstancedMesh(chevronGeo, chevronMat, CHEVRON_COLS.length);
  chevrons.name = PROLOGUE_CHEVRONS_MESH_NAME;
  chevrons.castShadow = false;
  chevrons.receiveShadow = false;

  const matrix = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < CHEVRON_COLS.length; i++) {
    const col = CHEVRON_COLS[i];
    if (col === undefined) continue;
    const pt = fractionalColToWorld(col, CORRIDOR_CENTER_ROW);
    pos.set(pt.x, FLOOR_Y, pt.z);
    matrix.compose(pos, quat, scale);
    chevrons.setMatrixAt(i, matrix);
  }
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

  const thresholds = new THREE.InstancedMesh(thresholdGeo, thresholdMat, BEAT_THRESHOLDS.length);
  thresholds.name = PROLOGUE_THRESHOLDS_MESH_NAME;
  thresholds.castShadow = false;
  thresholds.receiveShadow = false;

  for (let i = 0; i < BEAT_THRESHOLDS.length; i++) {
    const spec = BEAT_THRESHOLDS[i];
    if (!spec) continue;
    const pt = fractionalColToWorld(spec.col, CORRIDOR_CENTER_ROW);
    pos.set(pt.x, FLOOR_Y, pt.z);
    scale.set(spec.thicknessX, 1, spec.spanZ);
    matrix.compose(pos, quat, scale);
    thresholds.setMatrixAt(i, matrix);
  }
  thresholds.instanceMatrix.needsUpdate = true;
  thresholds.computeBoundingSphere();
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
    drawCallCount: 2,
    update(time: number, reducedMotion: boolean) {
      if (disposed) return;
      if (reducedMotion) {
        chevronMat.emissiveIntensity = 0.9;
        thresholdMat.emissiveIntensity = 0.72;
        return;
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.1);
      chevronMat.emissiveIntensity = 0.78 + pulse * 0.28;
      thresholdMat.emissiveIntensity = 0.62 + pulse * 0.2;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      chevrons.dispose();
      thresholds.dispose();
      chevronGeo.dispose();
      thresholdGeo.dispose();
      chevronMat.dispose();
      thresholdMat.dispose();
    },
  };
}
