/**
 * Outpost-04 (`projection_sanctuary`) Spatial Landmarks, Conduit Wayfinding,
 * Overhead Station Lightboxes, Watertight Ceiling Baffles, Atmospheric Micro-Details,
 * and Central Rotunda Sector 01 Tactical Hologram Diorama.
 *
 * Pure view-layer rig (`three/webgpu` + TSL only):
 *  - Radiates color-coded floor conduit strips from central rotunda `(23.5, 17.5)`
 *    toward Merchant, Gaffer, Supervisor, Proving Bay, and Warp Gate wings.
 *  - Renders instanced stenciled zone markers, overhead industrial lightboxes
 *    synchronized with `flicker.ts`, and watertight black ceiling baffles over walls/voids.
 *  - Drives the central rotunda Sector 01 Tactical Hologram Diorama with 3 canonical
 *    Sector 1 Zone nodes (`Corroded Noir`, `Subdeck Media`, `Cyanotype Vault`,
 *    `wingsCleared` 0..3) and a Boss threat core indicator (`bossDefeated`), with zero
 *    per-frame allocations in `syncDiorama()`.
 */
import * as THREE from 'three/webgpu';
import { calmFlickerLevel, type Flicker, flickerLevel } from '../../../engine/flicker';
import {
  createTerminalHologramMaterial,
  type TerminalHologramMaterial,
} from '../../../engine/materials/terminalHologram';
import { hexToWorld } from '../../../sim/hex';

const { abs, attribute, float, fract, mix, positionLocal, sin, smoothstep, step, uniform, uv, vec3, vec4 } =
  THREE.TSL;

/** Restrained hard-sci-fi brutalist floor cableway palette for the 5 Outpost-04 service wings. */
export const HUB_CONDUIT_COLORS = {
  merchant: 0xb88948, // muted industrial amber / tungsten
  gaffer: 0xb88948, // muted industrial amber / tungsten
  supervisor: 0x5c6875, // weathered slate
  provingBay: 0xb83244, // muted crimson
  warpGate: 0x2c9aa0, // desaturated cyan
} as const;

/** Maximum emissive intensity for Outpost-04 floor conduit inlays (<= 0.75 grounded bunker look). */
export const HUB_CONDUIT_EMISSIVE_INTENSITY = 0.55;

export type HubConduitWingId = keyof typeof HUB_CONDUIT_COLORS;

export const SECTOR_01_ZONE_COUNT = 3;
/** Backward-compatible alias for the 3 canonical Sector 1 Zones in the rotunda diorama. */
export const SECTOR_01_WING_COUNT = SECTOR_01_ZONE_COUNT;
export const MAX_HUB_LANDMARKS_DRAW_CALLS = 12;
/** Minimum dry/matte PBR roughness floor for Outpost-04 surfaces to prevent white specular clipping. */
export const HUB_MIN_SURFACE_ROUGHNESS = 0.55;
/** Minimum horizontal clearance (metres) around K-04's spawn for elevated rotunda landmarks & rain streaks. */
export const HUB_SPAWN_SIGHTLINE_CLEARANCE_M = 1.6;

export type Sector01DioramaZoneId = 'corroded_noir' | 'subdeck_media' | 'cyanotype_vault';

export interface Sector01DioramaZoneSpec {
  readonly id: Sector01DioramaZoneId;
  readonly label: string;
  readonly bossName: string;
  readonly accentColor: number;
}

/** Three canonical Sector 1 Zones represented by the central rotunda hologram diorama. */
export const SECTOR_01_DIORAMA_ZONES: readonly Sector01DioramaZoneSpec[] = Object.freeze([
  Object.freeze({
    id: 'corroded_noir',
    label: 'Corroded Noir',
    bossName: 'THE RORSCHACH AUDITOR',
    accentColor: 0xd1123f,
  }),
  Object.freeze({
    id: 'subdeck_media',
    label: 'Subdeck Media',
    bossName: 'DECK-05 SOVEREIGN',
    accentColor: 0xffb347,
  }),
  Object.freeze({
    id: 'cyanotype_vault',
    label: 'Cyanotype Vault',
    bossName: 'PRUSSIAN ARCHITECT',
    accentColor: 0x18e0d0,
  }),
]);

/** Central rotunda `@` cell coordinates from `PROJECTION_SANCTUARY`. */
export const HUB_ROTUNDA_CELL = Object.freeze({
  col: 23,
  row: 17,
  x: 23.5,
  z: 17.5,
});

/**
 * World-space offset (metres) from `HUB_ROTUNDA_CELL` (`@` spawn)
 * for the Sector 01 Tactical Hologram Diorama (exact 2.6 m clearance, unobstructed hero sightline).
 */
export const HUB_DIORAMA_WORLD_OFFSET = Object.freeze({
  x: 1.0,
  z: -2.4,
});

export interface HubWingSpec {
  readonly id: HubConduitWingId;
  readonly label: string;
  readonly cellX: number;
  readonly cellZ: number;
  readonly color: number;
  readonly flicker: Flicker;
}

/** Five primary Outpost-04 wings radiating from central rotunda `(23.5, 17.5)`. */
export const HUB_WING_SPECS: readonly HubWingSpec[] = Object.freeze([
  Object.freeze({
    id: 'merchant',
    label: 'MERCHANT // SUPPLY BAY',
    cellX: 14.5,
    cellZ: 10.5,
    color: HUB_CONDUIT_COLORS.merchant,
    flicker: 'steady',
  }),
  Object.freeze({
    id: 'gaffer',
    label: 'GAFFER // OPTICS LAB',
    cellX: 23.5,
    cellZ: 32.5,
    color: HUB_CONDUIT_COLORS.gaffer,
    flicker: 'pulse',
  }),
  Object.freeze({
    id: 'supervisor',
    label: 'SUPERVISOR // TELEMETRY',
    cellX: 4.5,
    cellZ: 17.5,
    color: HUB_CONDUIT_COLORS.supervisor,
    flicker: 'buzz',
  }),
  Object.freeze({
    id: 'provingBay',
    label: 'PROVING BAY // BALLISTICS',
    cellX: 32.5,
    cellZ: 10.5,
    color: HUB_CONDUIT_COLORS.provingBay,
    flicker: 'dying',
  }),
  Object.freeze({
    id: 'warpGate',
    label: 'WARP GATE // SECTOR 01',
    cellX: 44.5,
    cellZ: 17.5,
    color: HUB_CONDUIT_COLORS.warpGate,
    flicker: 'pulse',
  }),
]);

interface AuxiliaryStationLightboxSpec {
  readonly id: string;
  readonly cellX: number;
  readonly cellZ: number;
  readonly color: number;
  readonly flicker: Flicker;
}

const AUXILIARY_LIGHTBOX_SPECS: readonly AuxiliaryStationLightboxSpec[] = Object.freeze([
  { id: 'vending', cellX: 23.5, cellZ: 3.5, color: HUB_CONDUIT_COLORS.warpGate, flicker: 'buzz' },
  { id: 'proptable', cellX: 14.5, cellZ: 25.5, color: HUB_CONDUIT_COLORS.merchant, flicker: 'steady' },
  { id: 'dubbing', cellX: 31.5, cellZ: 25.5, color: HUB_CONDUIT_COLORS.supervisor, flicker: 'pulse' },
]);

/** Converts hub cell coordinates `(cx + 0.5, cy + 0.5)` into hex-world `(x, z)` metres (2-decimal parity with `LevelBuilder.toLevel`). */
export function cellToWorld(cellX: number, cellZ: number): { x: number; z: number } {
  const col = Math.floor(cellX);
  const row = Math.floor(cellZ);
  const w = hexToWorld(col, row);
  return {
    x: Math.round(w.x * 100) / 100,
    z: Math.round(w.z * 100) / 100,
  };
}

/** Pre-allocated diorama palette colors (zero per-frame allocations in `syncDiorama`). */
const COLOR_WING_LIT = new THREE.Color(HUB_CONDUIT_COLORS.warpGate);
const COLOR_WING_UNLIT = new THREE.Color(0x3a1420);
const COLOR_BOSS_THREAT = new THREE.Color(HUB_CONDUIT_COLORS.provingBay);
const COLOR_BOSS_NEUTRALIZED = new THREE.Color(HUB_CONDUIT_COLORS.warpGate);

const CONDUIT_SEGMENTS_PER_WING = 6;
const SKYLIGHT_RAIN_COUNT = 40;
const STEAM_VENT_COUNT = 16;

interface CeilingBaffleSpec {
  readonly cellX: number;
  readonly cellZ: number;
  readonly width: number;
  readonly depth: number;
}

/**
 * Outer perimeter ceiling baffles outside the hex grid border (`projection_sanctuary`).
 * Note: Every `Tile.WALL` and `Tile.VOID` hex cell already receives a watertight `#000000`
 * hex ceiling cap from `wallGeometry.ts`, so interior corner boxes must NOT be placed here
 * (they would overhang walkable hexes with straight rectangular edges).
 */
const CEILING_BAFFLE_SPECS: readonly CeilingBaffleSpec[] = Object.freeze([
  // Far outer north/south perimeter skirts strictly outside walkable hexes
  { cellX: 24, cellZ: -1.5, width: 56, depth: 1.6 },
  { cellX: 24, cellZ: 37.5, width: 56, depth: 1.6 },
  // Far outer west/east perimeter skirts strictly outside walkable hexes
  { cellX: -1.5, cellZ: 18, width: 1.6, depth: 40 },
  { cellX: 49.5, cellZ: 18, width: 1.6, depth: 40 },
]);

export interface HubLandmarksRig {
  readonly group: THREE.Group;
  readonly conduitsMesh: THREE.InstancedMesh;
  readonly zoneMarkersMesh: THREE.InstancedMesh;
  readonly lightboxHousingMesh: THREE.InstancedMesh;
  readonly lightboxTubeMesh: THREE.InstancedMesh;
  readonly ceilingBafflesMesh: THREE.InstancedMesh;
  readonly dioramaGroup: THREE.Group;
  readonly dioramaPedestalMesh: THREE.Mesh;
  readonly dioramaHologramMesh: THREE.Mesh;
  readonly dioramaWingNodesMesh: THREE.InstancedMesh;
  readonly dioramaBossCoreMesh: THREE.Mesh;
  readonly skylightRainMesh: THREE.InstancedMesh;
  readonly steamVentsMesh: THREE.InstancedMesh;
  syncDiorama(wingsCleared: number, bossDefeated: boolean, dtS: number, reduceFlashing?: boolean): void;
  dispose(): void;
  drawCallEstimate(): number;
}

function clampWingsCleared(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(SECTOR_01_WING_COUNT, Math.floor(value)));
}

function sanitizeDt(dtS: number): number {
  if (!Number.isFinite(dtS) || dtS <= 0) return 0;
  return Math.min(dtS, 0.25);
}

/** Deterministic PRNG (Mulberry32) for static skylight/steam scatter without `Math.random()`. */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates the Outpost-04 spatial landmarks, color-coded conduit wayfinding strips,
 * stenciled zone markers, overhead industrial lightboxes, watertight black ceiling baffles,
 * atmospheric skylight/steam micro-details, and central Sector 01 Tactical Hologram Diorama.
 */
export function createHubLandmarksRig(parent?: THREE.Object3D): HubLandmarksRig {
  const group = new THREE.Group();
  group.name = 'outpost04_hub_landmarks';
  if (parent) parent.add(group);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  // Shared animation & state uniforms updated in-place by syncDiorama().
  const uTime = uniform(0);
  const uBossDefeated = uniform(0);

  const rotundaWorld = cellToWorld(HUB_ROTUNDA_CELL.x, HUB_ROTUNDA_CELL.z);

  // Reusable scratch objects for build-time matrix composition only.
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const scratchColor = new THREE.Color();

  // ---------------------------------------------------------------------------
  // 1. Floor Conduit Wayfinding Strips (1 draw call, InstancedMesh)
  // ---------------------------------------------------------------------------
  const conduitTotal = HUB_WING_SPECS.length * CONDUIT_SEGMENTS_PER_WING;
  const conduitGeo = trackGeo(new THREE.BoxGeometry(1, 0.024, 0.24));
  const conduitColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(conduitTotal * 3), 3);
  const conduitPhaseAttr = new THREE.InstancedBufferAttribute(new Float32Array(conduitTotal), 1);
  conduitGeo.setAttribute('aStripColor', conduitColorAttr);
  conduitGeo.setAttribute('aStripPhase', conduitPhaseAttr);

  const aStripColor = attribute('aStripColor', 'vec3');
  const aStripPhase = attribute('aStripPhase', 'float');
  const conduitPulse = sin(uv().x.mul(6.28318).sub(uTime.mul(3.2)).add(aStripPhase))
    .mul(0.15)
    .add(0.85);
  const conduitMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.66,
      metalness: 0.35,
    }),
  );
  conduitMat.name = 'hub_conduit_strips_mat';
  conduitMat.colorNode = vec4(aStripColor.mul(0.32), 1);
  conduitMat.emissiveNode = aStripColor.mul(conduitPulse).mul(HUB_CONDUIT_EMISSIVE_INTENSITY);

  const conduitsMesh = new THREE.InstancedMesh(conduitGeo, conduitMat, conduitTotal);
  conduitsMesh.name = 'hub_conduit_strips';
  conduitsMesh.receiveShadow = true;
  conduitsMesh.castShadow = false;

  // ---------------------------------------------------------------------------
  // 2. Stenciled Zone Markers (1 draw call, InstancedMesh)
  // ---------------------------------------------------------------------------
  const markerGeo = trackGeo(new THREE.PlaneGeometry(1.9, 0.78));
  markerGeo.rotateX(-Math.PI / 2);
  const markerColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(HUB_WING_SPECS.length * 3), 3);
  markerGeo.setAttribute('aMarkerColor', markerColorAttr);

  const aMarkerColor = attribute('aMarkerColor', 'vec3');
  const markerUv = uv();
  // Procedural stencil border + directional chevron stripes in TSL
  const borderX = step(float(0.08), abs(markerUv.x.sub(0.5)).mul(2).oneMinus());
  const borderY = step(float(0.16), abs(markerUv.y.sub(0.5)).mul(2).oneMinus());
  const borderFrame = float(1).sub(borderX.mul(borderY));
  const chevron = step(0.45, fract(markerUv.x.mul(5.0).add(abs(markerUv.y.sub(0.5)).mul(2.0))));
  const stencilAlpha = borderFrame.max(chevron.mul(0.65)).mul(0.68);

  const markerMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  markerMat.name = 'hub_zone_markers_mat';
  markerMat.colorNode = vec4(aMarkerColor.mul(0.72), stencilAlpha);

  const zoneMarkersMesh = new THREE.InstancedMesh(markerGeo, markerMat, HUB_WING_SPECS.length);
  zoneMarkersMesh.name = 'hub_zone_markers';
  zoneMarkersMesh.renderOrder = 2;

  HUB_WING_SPECS.forEach((wing, wingIdx) => {
    const targetWorld = cellToWorld(wing.cellX, wing.cellZ);
    const dx = targetWorld.x - rotundaWorld.x;
    const dz = targetWorld.z - rotundaWorld.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 1;
    const dirZ = dist > 1e-4 ? dz / dist : 0;
    const yaw = Math.atan2(-dirZ, dirX);
    quat.setFromAxisAngle(up, yaw);

    scratchColor.setHex(wing.color);
    const startDist = 2.15;
    const endDist = Math.max(startDist + 1.2, dist - 1.35);
    const span = endDist - startDist;
    const stepLen = span / CONDUIT_SEGMENTS_PER_WING;
    const stripLen = Math.max(0.45, stepLen * 0.78);

    for (let s = 0; s < CONDUIT_SEGMENTS_PER_WING; s++) {
      const slot = wingIdx * CONDUIT_SEGMENTS_PER_WING + s;
      const d = startDist + (s + 0.5) * stepLen;
      pos.set(rotundaWorld.x + dirX * d, 0.022, rotundaWorld.z + dirZ * d);
      scl.set(stripLen, 1, 1);
      mat4.compose(pos, quat, scl);
      conduitsMesh.setMatrixAt(slot, mat4);
      conduitColorAttr.setXYZ(slot, scratchColor.r, scratchColor.g, scratchColor.b);
      conduitPhaseAttr.setX(slot, s * 0.75 + wingIdx * 0.4);
    }

    // Stenciled threshold marker perpendicular to conduit axis
    const markerDist = Math.max(startDist + 0.8, endDist - 0.35);
    quat.setFromAxisAngle(up, yaw + Math.PI / 2);
    pos.set(rotundaWorld.x + dirX * markerDist, 0.028, rotundaWorld.z + dirZ * markerDist);
    scl.set(1, 1, 1);
    mat4.compose(pos, quat, scl);
    zoneMarkersMesh.setMatrixAt(wingIdx, mat4);
    markerColorAttr.setXYZ(wingIdx, scratchColor.r, scratchColor.g, scratchColor.b);
  });

  conduitsMesh.instanceMatrix.needsUpdate = true;
  conduitsMesh.computeBoundingSphere();
  zoneMarkersMesh.instanceMatrix.needsUpdate = true;
  zoneMarkersMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 3. Overhead Industrial Station Lightboxes (2 draw calls, shared geo & mats)
  // ---------------------------------------------------------------------------
  const allLightboxes: ReadonlyArray<{
    id: string;
    cellX: number;
    cellZ: number;
    color: number;
    flicker: Flicker;
  }> = [...HUB_WING_SPECS, ...AUXILIARY_LIGHTBOX_SPECS];

  const lightboxCount = allLightboxes.length;
  const housingGeo = trackGeo(new THREE.BoxGeometry(2.05, 0.22, 0.58));
  const housingMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x16191e,
      roughness: 0.64,
      metalness: 0.48,
    }),
  );
  housingMat.name = 'hub_lightbox_housing_mat';

  const lightboxHousingMesh = new THREE.InstancedMesh(housingGeo, housingMat, lightboxCount);
  lightboxHousingMesh.name = 'hub_lightbox_housings';
  lightboxHousingMesh.castShadow = false;
  lightboxHousingMesh.receiveShadow = false;

  const tubeGeo = trackGeo(new THREE.BoxGeometry(1.78, 0.07, 0.34));
  const tubeColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(lightboxCount * 3), 3);
  const tubeFlickerAttr = new THREE.InstancedBufferAttribute(new Float32Array(lightboxCount).fill(1), 1);
  tubeFlickerAttr.setUsage(THREE.DynamicDrawUsage);
  tubeGeo.setAttribute('aTubeColor', tubeColorAttr);
  tubeGeo.setAttribute('aFlicker', tubeFlickerAttr);

  const aTubeColor = attribute('aTubeColor', 'vec3');
  const aFlicker = attribute('aFlicker', 'float');
  const tubeMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.58,
      metalness: 0.05,
    }),
  );
  tubeMat.name = 'hub_lightbox_tubes_mat';
  tubeMat.colorNode = vec4(aTubeColor.mul(0.35), 1);
  tubeMat.emissiveNode = aTubeColor.mul(aFlicker).mul(1.65);

  const lightboxTubeMesh = new THREE.InstancedMesh(tubeGeo, tubeMat, lightboxCount);
  lightboxTubeMesh.name = 'hub_lightbox_tubes';

  const lightboxFlickers: Flicker[] = [];
  allLightboxes.forEach((lb, idx) => {
    const wPos = cellToWorld(lb.cellX, lb.cellZ);
    const dx = wPos.x - rotundaWorld.x;
    const dz = wPos.z - rotundaWorld.z;
    const yaw = Math.atan2(-dz, dx) + Math.PI / 2;
    quat.setFromAxisAngle(up, yaw);

    pos.set(wPos.x, 3.24, wPos.z);
    scl.set(1, 1, 1);
    mat4.compose(pos, quat, scl);
    lightboxHousingMesh.setMatrixAt(idx, mat4);

    pos.set(wPos.x, 3.11, wPos.z);
    mat4.compose(pos, quat, scl);
    lightboxTubeMesh.setMatrixAt(idx, mat4);

    scratchColor.setHex(lb.color);
    tubeColorAttr.setXYZ(idx, scratchColor.r, scratchColor.g, scratchColor.b);
    tubeFlickerAttr.setX(idx, flickerLevel(lb.flicker, idx, 0));
    lightboxFlickers.push(lb.flicker);
  });

  lightboxHousingMesh.instanceMatrix.needsUpdate = true;
  lightboxHousingMesh.computeBoundingSphere();
  lightboxTubeMesh.instanceMatrix.needsUpdate = true;
  lightboxTubeMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 4. Watertight Black Ceilings Over Walls & Voids (1 draw call)
  // ---------------------------------------------------------------------------
  const baffleGeo = trackGeo(new THREE.BoxGeometry(1, 0.14, 1));
  const baffleMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x05070a,
      roughness: 0.96,
      metalness: 0.05,
    }),
  );
  baffleMat.name = 'hub_ceiling_baffles_mat';

  const ceilingBafflesMesh = new THREE.InstancedMesh(baffleGeo, baffleMat, CEILING_BAFFLE_SPECS.length);
  ceilingBafflesMesh.name = 'hub_ceiling_baffles';
  ceilingBafflesMesh.castShadow = false;
  ceilingBafflesMesh.receiveShadow = false;

  quat.identity();
  CEILING_BAFFLE_SPECS.forEach((baffle, idx) => {
    const wPos = cellToWorld(baffle.cellX, baffle.cellZ);
    pos.set(wPos.x, 2.67, wPos.z);
    scl.set(baffle.width, 1, baffle.depth);
    mat4.compose(pos, quat, scl);
    ceilingBafflesMesh.setMatrixAt(idx, mat4);
  });
  ceilingBafflesMesh.instanceMatrix.needsUpdate = true;
  ceilingBafflesMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 5. Central Rotunda — Sector 01 Tactical Hologram Diorama (4 draw calls)
  // ---------------------------------------------------------------------------
  const dioramaGroup = new THREE.Group();
  dioramaGroup.name = 'hub_tactical_diorama';
  dioramaGroup.position.set(
    rotundaWorld.x + HUB_DIORAMA_WORLD_OFFSET.x,
    0,
    rotundaWorld.z + HUB_DIORAMA_WORLD_OFFSET.z,
  );

  const pedestalGeo = trackGeo(new THREE.CylinderGeometry(0.92, 1.08, 0.62, 16));
  const pedestalMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x14181f,
      roughness: 0.64,
      metalness: 0.48,
    }),
  );
  pedestalMat.name = 'hub_diorama_pedestal_mat';
  const dioramaPedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
  dioramaPedestalMesh.name = 'hub_diorama_pedestal';
  dioramaPedestalMesh.position.set(0, 0.31, 0);
  dioramaPedestalMesh.castShadow = false;
  dioramaPedestalMesh.receiveShadow = true;

  // Hologram shell with lightweight TSL wireframe grid & scanline shader
  const holoGeo = trackGeo(new THREE.CylinderGeometry(0.86, 0.86, 0.72, 18, 4, true));
  const holoUv = uv();
  const wireX = step(0.88, fract(holoUv.x.mul(18.0)));
  const wireY = step(0.84, fract(holoUv.y.mul(6.0)));
  const wireframeMask = wireX.max(wireY);
  const scanline = sin(holoUv.y.mul(44.0).sub(uTime.mul(4.8)))
    .mul(0.5)
    .add(0.5);
  const edgeFade = smoothstep(0.0, 0.18, holoUv.y).mul(smoothstep(1.0, 0.82, holoUv.y));
  const holoThreat = vec3(0.82, 0.07, 0.25);
  const holoCleared = vec3(0.09, 0.88, 0.82);
  const holoTint = mix(holoThreat, holoCleared, uBossDefeated);
  const holoAlpha = wireframeMask.mul(0.52).add(scanline.mul(0.24)).mul(edgeFade);

  const holoMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  holoMat.name = 'hub_diorama_hologram_mat';
  holoMat.colorNode = vec4(holoTint.mul(0.95), holoAlpha.clamp(0, 0.72));

  const dioramaHologramMesh = new THREE.Mesh(holoGeo, holoMat);
  dioramaHologramMesh.name = 'hub_diorama_hologram';
  dioramaHologramMesh.position.set(0, 1.12, 0);
  dioramaHologramMesh.renderOrder = 3;

  // 3 Canonical Sector 1 Zone Nodes (1 InstancedMesh draw call)
  const wingNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const wingActiveAttr = new THREE.InstancedBufferAttribute(
    new Float32Array(SECTOR_01_WING_COUNT).fill(0.18),
    1,
  );
  wingActiveAttr.setUsage(THREE.DynamicDrawUsage);
  const wingColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(SECTOR_01_WING_COUNT * 3), 3);
  wingColorAttr.setUsage(THREE.DynamicDrawUsage);
  wingNodeGeo.setAttribute('aNodeActive', wingActiveAttr);
  wingNodeGeo.setAttribute('aNodeColor', wingColorAttr);

  const aNodeActive = attribute('aNodeActive', 'float');
  const aNodeColor = attribute('aNodeColor', 'vec3');
  const nodePulse = sin(uTime.mul(3.5).add(uv().y.mul(6.28318)))
    .mul(0.18)
    .add(0.82);

  const wingNodeMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  wingNodeMat.name = 'hub_diorama_wing_nodes_mat';
  wingNodeMat.colorNode = vec4(
    aNodeColor.mul(aNodeActive).mul(nodePulse).mul(1.15),
    aNodeActive.clamp(0.18, 1),
  );

  const dioramaWingNodesMesh = new THREE.InstancedMesh(wingNodeGeo, wingNodeMat, SECTOR_01_WING_COUNT);
  dioramaWingNodesMesh.name = 'hub_diorama_wing_nodes';
  dioramaWingNodesMesh.renderOrder = 4;
  dioramaWingNodesMesh.userData.zoneIds = SECTOR_01_DIORAMA_ZONES.map((z) => z.id);
  dioramaWingNodesMesh.userData.zoneLabels = SECTOR_01_DIORAMA_ZONES.map((z) => z.label);

  quat.identity();
  scl.set(1, 1, 1);
  for (let i = 0; i < SECTOR_01_WING_COUNT; i++) {
    const angle = (i / SECTOR_01_WING_COUNT) * Math.PI * 2;
    pos.set(Math.cos(angle) * 0.62, 1.1, Math.sin(angle) * 0.62);
    mat4.compose(pos, quat, scl);
    dioramaWingNodesMesh.setMatrixAt(i, mat4);
    // Pre-initialize instanceColor buffer so subsequent setColorAt calls allocate zero memory.
    dioramaWingNodesMesh.setColorAt(i, COLOR_WING_UNLIT);
    wingColorAttr.setXYZ(i, COLOR_WING_UNLIT.r, COLOR_WING_UNLIT.g, COLOR_WING_UNLIT.b);
    wingActiveAttr.setX(i, 0.18);
  }
  dioramaWingNodesMesh.instanceMatrix.needsUpdate = true;
  if (dioramaWingNodesMesh.instanceColor) dioramaWingNodesMesh.instanceColor.needsUpdate = true;
  dioramaWingNodesMesh.computeBoundingSphere();

  // Boss Threat Core Indicator (1 Mesh draw call)
  const bossCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.22, 0));
  const bossScan = sin(uv().y.mul(22.0).add(uTime.mul(5.2)))
    .mul(0.25)
    .add(0.85);
  const bossCoreColor = mix(
    vec3(COLOR_BOSS_THREAT.r, COLOR_BOSS_THREAT.g, COLOR_BOSS_THREAT.b),
    vec3(COLOR_BOSS_NEUTRALIZED.r, COLOR_BOSS_NEUTRALIZED.g, COLOR_BOSS_NEUTRALIZED.b),
    uBossDefeated,
  );
  const bossCoreMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      color: COLOR_BOSS_THREAT.getHex(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  bossCoreMat.name = 'hub_diorama_boss_core_mat';
  bossCoreMat.colorNode = vec4(bossCoreColor.mul(bossScan).mul(1.2), 0.88);

  const dioramaBossCoreMesh = new THREE.Mesh(bossCoreGeo, bossCoreMat);
  dioramaBossCoreMesh.name = 'hub_diorama_boss_core';
  dioramaBossCoreMesh.position.set(0, 1.18, 0);
  dioramaBossCoreMesh.renderOrder = 4;

  dioramaGroup.add(dioramaPedestalMesh, dioramaHologramMesh, dioramaWingNodesMesh, dioramaBossCoreMesh);

  // ---------------------------------------------------------------------------
  // 6. Atmospheric Micro-Details: Skylight Rain Streaks & Steam Vents (2 draw calls)
  // ---------------------------------------------------------------------------
  const rng = createSeededRng(0x04015a4c);

  const rainGeo = trackGeo(new THREE.PlaneGeometry(0.018, 0.56));
  const rainSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(SKYLIGHT_RAIN_COUNT), 1);
  rainGeo.setAttribute('aRainSeed', rainSeedAttr);
  const aRainSeed = attribute('aRainSeed', 'float');
  const rainFall = fract(aRainSeed.add(uTime.mul(1.65)));
  const rainAlpha = sin(rainFall.mul(Math.PI)).mul(0.32);

  const rainMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  rainMat.name = 'hub_skylight_rain_mat';
  rainMat.positionNode = positionLocal.add(vec3(0, float(1).sub(rainFall).mul(4.5), 0));
  rainMat.colorNode = vec4(vec3(0.62, 0.71, 0.8), rainAlpha);

  const skylightRainMesh = new THREE.InstancedMesh(rainGeo, rainMat, SKYLIGHT_RAIN_COUNT);
  skylightRainMesh.name = 'hub_skylight_rain';
  skylightRainMesh.renderOrder = 3;

  scl.set(1, 1, 1);
  for (let i = 0; i < SKYLIGHT_RAIN_COUNT; i++) {
    let theta = rng() * Math.PI * 2;
    const radius = HUB_SPAWN_SIGHTLINE_CLEARANCE_M + rng() * 2.6;
    // Keep the immediate SE camera-to-spawn sightline corridor clear of vertical rain streaks.
    if (theta > 0.45 && theta < 1.12 && radius < 2.8) {
      theta += Math.PI;
    }
    quat.setFromAxisAngle(up, rng() * Math.PI);
    pos.set(
      rotundaWorld.x + Math.cos(theta) * radius,
      0.4 + rng() * 1.6,
      rotundaWorld.z + Math.sin(theta) * radius,
    );
    mat4.compose(pos, quat, scl);
    skylightRainMesh.setMatrixAt(i, mat4);
    rainSeedAttr.setX(i, rng());
  }
  skylightRainMesh.instanceMatrix.needsUpdate = true;
  skylightRainMesh.computeBoundingSphere();

  const steamGeo = trackGeo(new THREE.PlaneGeometry(0.55, 0.55));
  const steamSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(STEAM_VENT_COUNT), 1);
  steamGeo.setAttribute('aSteamSeed', steamSeedAttr);
  const aSteamSeed = attribute('aSteamSeed', 'float');
  const steamPhase = fract(aSteamSeed.add(uTime.mul(0.28)));
  const steamAlpha = sin(steamPhase.mul(Math.PI)).mul(0.18);

  const steamMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  steamMat.name = 'hub_steam_vents_mat';
  steamMat.positionNode = positionLocal.add(vec3(0, steamPhase.mul(1.8), 0));
  steamMat.colorNode = vec4(vec3(0.35, 0.42, 0.5), steamAlpha);

  const steamVentsMesh = new THREE.InstancedMesh(steamGeo, steamMat, STEAM_VENT_COUNT);
  steamVentsMesh.name = 'hub_steam_vents';
  steamVentsMesh.renderOrder = 3;

  for (let i = 0; i < STEAM_VENT_COUNT; i++) {
    const theta = (i / STEAM_VENT_COUNT) * Math.PI * 2;
    const radius = 3.2 + rng() * 2.2;
    quat.setFromAxisAngle(up, theta);
    pos.set(rotundaWorld.x + Math.cos(theta) * radius, 0.15, rotundaWorld.z + Math.sin(theta) * radius);
    mat4.compose(pos, quat, scl);
    steamVentsMesh.setMatrixAt(i, mat4);
    steamSeedAttr.setX(i, rng());
  }
  steamVentsMesh.instanceMatrix.needsUpdate = true;
  steamVentsMesh.computeBoundingSphere();

  group.add(
    conduitsMesh,
    zoneMarkersMesh,
    lightboxHousingMesh,
    lightboxTubeMesh,
    ceilingBafflesMesh,
    dioramaGroup,
    skylightRainMesh,
    steamVentsMesh,
  );

  // Sync state tracking (primitives only — zero per-frame allocations)
  let elapsedS = 0;
  let lastWingsCleared = -1;
  let lastBossDefeated: boolean | null = null;
  let disposed = false;

  const syncDiorama = (
    wingsCleared: number,
    bossDefeated: boolean,
    dtS: number,
    reduceFlashing = false,
  ): void => {
    if (disposed) return;

    const dt = sanitizeDt(dtS);
    elapsedS += dt;
    uTime.value = elapsedS;

    const clampedWings = clampWingsCleared(wingsCleared);
    const defeated = Boolean(bossDefeated);

    if (clampedWings !== lastWingsCleared) {
      for (let i = 0; i < SECTOR_01_WING_COUNT; i++) {
        const isLit = i < clampedWings;
        const c = isLit ? COLOR_WING_LIT : COLOR_WING_UNLIT;
        dioramaWingNodesMesh.setColorAt(i, c);
        wingColorAttr.setXYZ(i, c.r, c.g, c.b);
        wingActiveAttr.setX(i, isLit ? 1.0 : 0.18);
      }
      if (dioramaWingNodesMesh.instanceColor) {
        dioramaWingNodesMesh.instanceColor.needsUpdate = true;
      }
      wingColorAttr.needsUpdate = true;
      wingActiveAttr.needsUpdate = true;
      lastWingsCleared = clampedWings;
    }

    if (defeated !== lastBossDefeated) {
      uBossDefeated.value = defeated ? 1 : 0;
      bossCoreMat.color.copy(defeated ? COLOR_BOSS_NEUTRALIZED : COLOR_BOSS_THREAT);
      lastBossDefeated = defeated;
    }

    // Read-only metadata mirror for diagnostics/tests
    dioramaGroup.userData.wingsCleared = clampedWings;
    dioramaGroup.userData.zonesCleared = clampedWings;
    dioramaGroup.userData.bossDefeated = defeated;
    dioramaWingNodesMesh.userData.litCount = clampedWings;
    dioramaBossCoreMesh.userData.bossDefeated = defeated;

    // Update overhead industrial fluorescent tube flicker in-place via `flickerLevel`
    const tick = Math.floor(elapsedS * 60);
    const levelOf = reduceFlashing ? calmFlickerLevel : flickerLevel;
    for (let i = 0; i < lightboxCount; i++) {
      const kind = lightboxFlickers[i] ?? 'steady';
      tubeFlickerAttr.setX(i, levelOf(kind, i, tick));
    }
    tubeFlickerAttr.needsUpdate = true;

    // Smooth tactical rotation & core bobbing
    dioramaHologramMesh.rotation.y += dt * 0.35;
    dioramaWingNodesMesh.rotation.y -= dt * 0.22;
    dioramaBossCoreMesh.rotation.y += dt * (defeated ? 0.45 : 1.4);
    dioramaBossCoreMesh.position.y = 1.18 + Math.sin(elapsedS * (defeated ? 1.6 : 4.2)) * 0.04;
  };

  // Initialize default state once so buffers and metadata are coherent immediately on creation.
  syncDiorama(0, false, 0);

  const drawCallEstimate = (): number => {
    if (disposed) return 0;
    let calls = 0;
    group.traverse((obj) => {
      if (!obj.visible) return;
      if (obj instanceof THREE.InstancedMesh) {
        if (obj.count > 0) calls += 1;
      } else if (obj instanceof THREE.Mesh) {
        calls += 1;
      }
    });
    return calls;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    group.clear();
    dioramaGroup.clear();
  };

  return {
    group,
    conduitsMesh,
    zoneMarkersMesh,
    lightboxHousingMesh,
    lightboxTubeMesh,
    ceilingBafflesMesh,
    dioramaGroup,
    dioramaPedestalMesh,
    dioramaHologramMesh,
    dioramaWingNodesMesh,
    dioramaBossCoreMesh,
    skylightRainMesh,
    steamVentsMesh,
    syncDiorama,
    dispose,
    drawCallEstimate,
  };
}

// ---------------------------------------------------------------------------
// Outpost II (`hub_foundry`) 3-Zone Foundry Holographic Diorama & Conduits
// ---------------------------------------------------------------------------

export type Sector02DioramaZoneId = 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew';

export interface Sector02DioramaZoneSpec {
  readonly id: Sector02DioramaZoneId;
  readonly label: string;
  readonly bossName: string;
  readonly accentColor: number;
}

export const SECTOR_02_ZONE_COUNT = 3;

export const SECTOR_02_DIORAMA_ZONES: readonly Sector02DioramaZoneSpec[] = Object.freeze([
  Object.freeze({
    id: 'sodium_lightbox',
    label: 'Sodium Lightbox',
    bossName: 'MONOLITH ARBITER',
    accentColor: 0xffb347,
  }),
  Object.freeze({
    id: 'ferrofluid_forge',
    label: 'Ferrofluid Forge',
    bossName: 'COPPER-OXIDE PRIME',
    accentColor: 0x18e0d0,
  }),
  Object.freeze({
    id: 'amber_dew',
    label: 'Amber Dew',
    bossName: 'AMBER MANIFOLD',
    accentColor: 0xff5a1f,
  }),
]);

export interface FoundryHubLandmarksRig {
  readonly group: THREE.Group;
  readonly dioramaGroup: THREE.Group;
  readonly dioramaPedestalMesh: THREE.Mesh;
  readonly dioramaHologramMesh: THREE.Mesh;
  readonly dioramaZoneNodesMesh: THREE.InstancedMesh;
  readonly dioramaCapstoneCoreMesh: THREE.Mesh;
  syncDiorama(zonesCleared: number, capstoneDefeated: boolean, dtS: number): void;
  dispose(): void;
}

const FOUNDRY_ZONE_NODE_UNLIT = new THREE.Color(0x4a2a14);
const FOUNDRY_CAPSTONE_THREAT = new THREE.Color(0xff5a1f);
const FOUNDRY_CAPSTONE_CLEARED = new THREE.Color(0x18e0d0);

const FOUNDRY_CONDUIT_TARGETS: ReadonlyArray<{ cellX: number; cellZ: number; color: number }> = [
  { cellX: 8.5, cellZ: 3.5, color: 0xffb347 }, // merchant
  { cellX: 24.5, cellZ: 3.5, color: 0x18e0d0 }, // vending / stash
  { cellX: 40.5, cellZ: 3.5, color: 0x18e0d0 }, // supervisor
  { cellX: 8.5, cellZ: 28.5, color: 0xff6a1f }, // gaffer / furnace calibrator
  { cellX: 24.5, cellZ: 28.5, color: 0xc8922a }, // proptable / armor smith
  { cellX: 40.5, cellZ: 28.5, color: 0xd1123f }, // dubbing / proving console
  { cellX: 50.5, cellZ: 15.5, color: 0x18e0d0 }, // gate
];

/**
 * Creates the Outpost II (`hub_foundry`) spatial diorama & wayfinding conduit strips
 * displaying the 3 Sector II Foundry zones (`sodium_lightbox`, `ferrofluid_forge`, `amber_dew`)
 * and `cobalt_leviathan` capstone status without disturbing Outpost-04 (`projection_sanctuary`).
 */
export function createFoundryHubLandmarksRig(parent?: THREE.Object3D): FoundryHubLandmarksRig {
  const group = new THREE.Group();
  group.name = 'outpost02_hub_landmarks';
  if (parent) parent.add(group);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const holoDisposables: TerminalHologramMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  const uTime = uniform(0);
  const uCapstoneDefeated = uniform(0);

  // Place diorama on open floor north of central spine (~6.2m from spawn at (6,15))
  const dioramaWorld = cellToWorld(12.5, 13.0);
  const spineWorld = cellToWorld(24.5, 15.5);

  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const scratchColor = new THREE.Color();

  // Floor conduit strips linking central spine to the 7 Outpost II stations
  const conduitGeo = trackGeo(new THREE.BoxGeometry(1, 0.024, 0.22));
  const conduitTotal = FOUNDRY_CONDUIT_TARGETS.length * 4;
  const conduitColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(conduitTotal * 3), 3);
  conduitGeo.setAttribute('aStripColor', conduitColorAttr);
  const aStripColor = attribute('aStripColor', 'vec3');
  const conduitPulse = sin(uv().x.mul(6.28318).sub(uTime.mul(2.8)))
    .mul(0.15)
    .add(0.85);
  const conduitMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.62,
      metalness: 0.42,
    }),
  );
  conduitMat.name = 'hub2_conduit_strips_mat';
  conduitMat.colorNode = vec4(aStripColor.mul(0.32), 1);
  conduitMat.emissiveNode = aStripColor.mul(conduitPulse).mul(0.55);

  const conduitsMesh = new THREE.InstancedMesh(conduitGeo, conduitMat, conduitTotal);
  conduitsMesh.name = 'hub2_conduit_strips';
  conduitsMesh.receiveShadow = true;

  FOUNDRY_CONDUIT_TARGETS.forEach((target, idx) => {
    const w = cellToWorld(target.cellX, target.cellZ);
    const dx = w.x - spineWorld.x;
    const dz = w.z - spineWorld.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 1;
    const dirZ = dist > 1e-4 ? dz / dist : 0;
    const yaw = Math.atan2(-dirZ, dirX);
    quat.setFromAxisAngle(up, yaw);
    scratchColor.setHex(target.color);
    const startDist = 2.0;
    const endDist = Math.max(startDist + 1.0, dist - 1.5);
    const stepLen = (endDist - startDist) / 4;
    const stripLen = Math.max(0.5, stepLen * 0.72);
    for (let s = 0; s < 4; s++) {
      const slot = idx * 4 + s;
      const d = startDist + (s + 0.5) * stepLen;
      pos.set(spineWorld.x + dirX * d, 0.022, spineWorld.z + dirZ * d);
      scl.set(stripLen, 1, 1);
      mat4.compose(pos, quat, scl);
      conduitsMesh.setMatrixAt(slot, mat4);
      conduitColorAttr.setXYZ(slot, scratchColor.r, scratchColor.g, scratchColor.b);
    }
  });
  conduitsMesh.instanceMatrix.needsUpdate = true;
  conduitsMesh.computeBoundingSphere();

  // Central Foundry 3-Zone Holographic Diorama
  const dioramaGroup = new THREE.Group();
  dioramaGroup.name = 'hub2_foundry_diorama';
  dioramaGroup.position.set(dioramaWorld.x, 0, dioramaWorld.z);

  const pedestalGeo = trackGeo(new THREE.CylinderGeometry(0.88, 1.06, 0.64, 8));
  const pedestalMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x1a1510,
      roughness: 0.6,
      metalness: 0.55,
    }),
  );
  pedestalMat.name = 'hub2_diorama_pedestal_mat';
  const dioramaPedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
  dioramaPedestalMesh.name = 'hub2_diorama_pedestal';
  dioramaPedestalMesh.position.set(0, 0.32, 0);
  dioramaPedestalMesh.receiveShadow = true;

  const holoMat = createTerminalHologramMaterial({
    accentHex: 0xffb347,
    secondaryHex: 0x18e0d0,
    baseOpacity: 0.78,
    name: 'hub2_diorama_hologram_mat',
  });
  holoDisposables.push(holoMat);

  const holoGeo = trackGeo(new THREE.CylinderGeometry(0.84, 0.84, 0.74, 18, 4, true));
  const dioramaHologramMesh = new THREE.Mesh(holoGeo, holoMat.material);
  dioramaHologramMesh.name = 'hub2_diorama_hologram';
  dioramaHologramMesh.position.set(0, 1.14, 0);
  dioramaHologramMesh.renderOrder = 3;

  // 3 Sector 2 Zone Nodes (Sodium Lightbox, Ferrofluid Forge, Amber Dew)
  const zoneNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.12, 0));
  const zoneActiveAttr = new THREE.InstancedBufferAttribute(
    new Float32Array(SECTOR_02_ZONE_COUNT).fill(0.24),
    1,
  );
  zoneActiveAttr.setUsage(THREE.DynamicDrawUsage);
  const zoneColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(SECTOR_02_ZONE_COUNT * 3), 3);
  zoneColorAttr.setUsage(THREE.DynamicDrawUsage);
  zoneNodeGeo.setAttribute('aZoneActive', zoneActiveAttr);
  zoneNodeGeo.setAttribute('aZoneColor', zoneColorAttr);

  const aZoneActive = attribute('aZoneActive', 'float');
  const aZoneColor = attribute('aZoneColor', 'vec3');
  const zonePulse = sin(uTime.mul(3.2).add(uv().y.mul(6.28318)))
    .mul(0.18)
    .add(0.82);
  const zoneNodeMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  zoneNodeMat.name = 'hub2_diorama_zone_nodes_mat';
  zoneNodeMat.colorNode = vec4(
    aZoneColor.mul(aZoneActive).mul(zonePulse).mul(1.2),
    aZoneActive.clamp(0.22, 1),
  );

  const dioramaZoneNodesMesh = new THREE.InstancedMesh(zoneNodeGeo, zoneNodeMat, SECTOR_02_ZONE_COUNT);
  dioramaZoneNodesMesh.name = 'hub2_diorama_zone_nodes';
  dioramaZoneNodesMesh.renderOrder = 4;
  dioramaZoneNodesMesh.userData.zoneIds = SECTOR_02_DIORAMA_ZONES.map((z) => z.id);
  dioramaZoneNodesMesh.userData.zoneLabels = SECTOR_02_DIORAMA_ZONES.map((z) => z.label);

  quat.identity();
  scl.set(1, 1, 1);
  for (let i = 0; i < SECTOR_02_ZONE_COUNT; i++) {
    const angle = (i / SECTOR_02_ZONE_COUNT) * Math.PI * 2;
    pos.set(Math.cos(angle) * 0.58, 1.12, Math.sin(angle) * 0.58);
    mat4.compose(pos, quat, scl);
    dioramaZoneNodesMesh.setMatrixAt(i, mat4);
    dioramaZoneNodesMesh.setColorAt(i, FOUNDRY_ZONE_NODE_UNLIT);
    zoneColorAttr.setXYZ(i, FOUNDRY_ZONE_NODE_UNLIT.r, FOUNDRY_ZONE_NODE_UNLIT.g, FOUNDRY_ZONE_NODE_UNLIT.b);
  }
  dioramaZoneNodesMesh.instanceMatrix.needsUpdate = true;
  if (dioramaZoneNodesMesh.instanceColor) dioramaZoneNodesMesh.instanceColor.needsUpdate = true;
  dioramaZoneNodesMesh.computeBoundingSphere();

  // Capstone Boss Core (Cobalt Leviathan)
  const coreGeo = trackGeo(new THREE.OctahedronGeometry(0.22, 0));
  const coreScan = sin(uv().y.mul(22.0).add(uTime.mul(5.0)))
    .mul(0.25)
    .add(0.85);
  const coreColor = mix(
    vec3(FOUNDRY_CAPSTONE_THREAT.r, FOUNDRY_CAPSTONE_THREAT.g, FOUNDRY_CAPSTONE_THREAT.b),
    vec3(FOUNDRY_CAPSTONE_CLEARED.r, FOUNDRY_CAPSTONE_CLEARED.g, FOUNDRY_CAPSTONE_CLEARED.b),
    uCapstoneDefeated,
  );
  const coreMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      color: FOUNDRY_CAPSTONE_THREAT.getHex(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  coreMat.name = 'hub2_diorama_capstone_core_mat';
  coreMat.colorNode = vec4(coreColor.mul(coreScan).mul(1.2), 0.9);

  const dioramaCapstoneCoreMesh = new THREE.Mesh(coreGeo, coreMat);
  dioramaCapstoneCoreMesh.name = 'hub2_diorama_capstone_core';
  dioramaCapstoneCoreMesh.position.set(0, 1.2, 0);
  dioramaCapstoneCoreMesh.renderOrder = 4;

  dioramaGroup.add(dioramaPedestalMesh, dioramaHologramMesh, dioramaZoneNodesMesh, dioramaCapstoneCoreMesh);
  group.add(conduitsMesh, dioramaGroup);

  let elapsedS = 0;
  let lastZonesCleared = -1;
  let lastCapstoneDefeated: boolean | null = null;
  let disposed = false;

  const syncDiorama = (zonesCleared: number, capstoneDefeated: boolean, dtS: number): void => {
    if (disposed) return;
    const dt = sanitizeDt(dtS);
    elapsedS += dt;
    uTime.value = elapsedS;
    holoMat.update(elapsedS, capstoneDefeated ? 1.15 : 0.95);

    const clamped = Number.isFinite(zonesCleared)
      ? Math.max(0, Math.min(SECTOR_02_ZONE_COUNT, Math.floor(zonesCleared)))
      : 0;
    const defeated = Boolean(capstoneDefeated);

    if (clamped !== lastZonesCleared) {
      for (let i = 0; i < SECTOR_02_ZONE_COUNT; i++) {
        const spec = SECTOR_02_DIORAMA_ZONES[i];
        const isLit = i < clamped;
        if (isLit && spec) {
          scratchColor.setHex(spec.accentColor);
        } else {
          scratchColor.copy(FOUNDRY_ZONE_NODE_UNLIT);
        }
        dioramaZoneNodesMesh.setColorAt(i, scratchColor);
        zoneColorAttr.setXYZ(i, scratchColor.r, scratchColor.g, scratchColor.b);
        zoneActiveAttr.setX(i, isLit ? 1.0 : 0.24);
      }
      if (dioramaZoneNodesMesh.instanceColor) {
        dioramaZoneNodesMesh.instanceColor.needsUpdate = true;
      }
      zoneColorAttr.needsUpdate = true;
      zoneActiveAttr.needsUpdate = true;
      lastZonesCleared = clamped;
    }

    if (defeated !== lastCapstoneDefeated) {
      uCapstoneDefeated.value = defeated ? 1 : 0;
      coreMat.color.copy(defeated ? FOUNDRY_CAPSTONE_CLEARED : FOUNDRY_CAPSTONE_THREAT);
      lastCapstoneDefeated = defeated;
    }

    dioramaGroup.userData.zonesCleared = clamped;
    dioramaGroup.userData.capstoneDefeated = defeated;
    dioramaZoneNodesMesh.userData.litCount = clamped;
    dioramaCapstoneCoreMesh.userData.capstoneDefeated = defeated;

    dioramaHologramMesh.rotation.y += dt * 0.32;
    dioramaZoneNodesMesh.rotation.y -= dt * 0.25;
    dioramaCapstoneCoreMesh.rotation.y += dt * (defeated ? 0.5 : 1.45);
    dioramaCapstoneCoreMesh.position.y = 1.2 + Math.sin(elapsedS * (defeated ? 1.8 : 4.2)) * 0.04;
  };

  syncDiorama(0, false, 0);

  return {
    group,
    dioramaGroup,
    dioramaPedestalMesh,
    dioramaHologramMesh,
    dioramaZoneNodesMesh,
    dioramaCapstoneCoreMesh,
    syncDiorama,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
      for (const hm of holoDisposables) hm.dispose();
      group.clear();
      dioramaGroup.clear();
    },
  };
}
