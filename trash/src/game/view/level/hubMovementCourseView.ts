/**
 * Outpost-04 (`projection_sanctuary`) Locomotion & Dodge Course 3D View.
 *
 * Pure view-layer rig (`three/webgpu` + `THREE.TSL` only):
 *  - Renders the 4 traction surface strips (`concrete`, `wet_asphalt`, `cyan_paint`, `ferrofluid`)
 *    aligned 1:1 with `DEFAULT_SPRINT_ZONES` using a single instanced `MeshStandardNodeMaterial`.
 *  - Renders instanced angled hex-bollard slalom posts (`CylinderGeometry(..., 6)`) along the
 *    corridor for diagonal tangential wall-sliding readability.
 *  - Renders entry/exit laser gate pylons and additive laser gate beams shifting color across
 *    `'idle'`, `'running'`, and `'finished'` sprint gate phases.
 *  - Renders a wall LED best-tick board adjacent to the finish gate backed by a pre-allocated
 *    `DataTexture` 5x7 dot-matrix buffer.
 *  - Keeps total draw calls <= 8, allocates zero objects in `sync()`, and runs cleanly on both
 *    WebGPU and `?forceWebGL=1` (WebGL 2) as well as headless Node unit tests.
 */
import * as THREE from 'three/webgpu';
import {
  DEFAULT_SPRINT_GATE_CONFIG,
  DEFAULT_SPRINT_ZONES,
  formatSprintLedText,
  type SprintGatePhase,
  type SprintGateState,
  TRACTION_SURFACE_META,
  type TractionSurfaceId,
} from '../../../sim/systems/hubSprintGate';

const {
  abs,
  attribute,
  cos,
  float,
  fract,
  mix,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec3,
  vec4,
} = THREE.TSL;

export const MAX_MOVEMENT_COURSE_DRAW_CALLS = 8;

export const LED_TEXTURE_WIDTH = 160;
export const LED_TEXTURE_HEIGHT = 24;

export interface SlalomBollardSpec {
  readonly x: number;
  readonly z: number;
  readonly yawRad: number;
  readonly tiltRad: number;
}

/**
 * 8 angled hexagonal slalom bollards staggered through the 4 traction zones (`z` around 14.0 m)
 * so runners can weave cleanly or glance off angled hex faces.
 */
export const COURSE_BOLLARD_SPECS: readonly SlalomBollardSpec[] = Object.freeze([
  Object.freeze({ x: 12.8, z: 13.05, yawRad: Math.PI / 6, tiltRad: 0.06 }),
  Object.freeze({ x: 15.1, z: 14.95, yawRad: -Math.PI / 6, tiltRad: -0.06 }),
  Object.freeze({ x: 17.6, z: 13.05, yawRad: Math.PI / 5, tiltRad: 0.07 }),
  Object.freeze({ x: 20.1, z: 14.95, yawRad: -Math.PI / 5, tiltRad: -0.07 }),
  Object.freeze({ x: 22.6, z: 13.05, yawRad: Math.PI / 6, tiltRad: 0.06 }),
  Object.freeze({ x: 25.1, z: 14.95, yawRad: -Math.PI / 6, tiltRad: -0.06 }),
  Object.freeze({ x: 27.6, z: 13.05, yawRad: Math.PI / 5, tiltRad: 0.07 }),
  Object.freeze({ x: 29.8, z: 14.95, yawRad: -Math.PI / 5, tiltRad: -0.07 }),
]);

export interface GatePhaseColorPair {
  readonly entry: number;
  readonly exit: number;
}

/** High-contrast semantic colors for entry and exit laser gate pylons across all 3 phases. */
export const SPRINT_GATE_PHASE_COLORS: Readonly<Record<SprintGatePhase, GatePhaseColorPair>> = Object.freeze({
  idle: Object.freeze({ entry: 0x18e0d0, exit: 0x567280 }),
  running: Object.freeze({ entry: 0xff7b1c, exit: 0xffd147 }),
  finished: Object.freeze({ entry: 0x26d99a, exit: 0x00ff88 }),
});

const SURFACE_KIND_INDEX: Readonly<Record<TractionSurfaceId, number>> = {
  concrete: 0,
  wet_asphalt: 1,
  cyan_paint: 2,
  ferrofluid: 3,
};

/** 5x7 dot-matrix bitmap glyphs (each row is a 5-bit MSB-left mask). */
const LED_FONT_5X7: Readonly<Record<string, readonly number[]>> = {
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  '-': [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  ':': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1c, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1c],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  s: [0x00, 0x00, 0x0f, 0x10, 0x0e, 0x01, 0x1e],
};

const FALLBACK_GLYPH: readonly number[] = [0x1f, 0x11, 0x15, 0x15, 0x15, 0x11, 0x1f];

/**
 * Rasterizes LED text into a pre-allocated RGBA `Uint8Array` buffer with zero heap allocations.
 * Uses bottom-up texture row order (`flipY = false`) so UV `(0, 1)` sits cleanly at the top edge.
 */
function renderLedMatrix(
  data: Uint8Array,
  width: number,
  height: number,
  text: string,
  fgR: number,
  fgG: number,
  fgB: number,
): void {
  // 1) Fill background and subtle recessed 1px matrix bezel
  for (let py = 0; py < height; py++) {
    const isBorder = py === 0 || py === height - 1;
    for (let px = 0; px < width; px++) {
      const idx = (py * width + px) * 4;
      const edge = isBorder || px === 0 || px === width - 1;
      data[idx] = edge ? 22 : 7;
      data[idx + 1] = edge ? 32 : 11;
      data[idx + 2] = edge ? 42 : 16;
      data[idx + 3] = 255;
    }
  }

  // 2) Draw centered 5x7 glyphs scaled 2x vertically for high-visibility industrial signage
  const stride = 6;
  const maxChars = Math.max(1, Math.floor((width - 8) / stride));
  const charCount = Math.min(text.length, maxChars);
  const totalTextWidth = charCount * stride - 1;
  const startX = Math.max(4, Math.floor((width - totalTextWidth) * 0.5));
  const scaleY = 2;
  const glyphHeight = 7 * scaleY;
  const startY = Math.max(2, Math.floor((height - glyphHeight) * 0.5));

  for (let c = 0; c < charCount; c++) {
    const ch = text[c] ?? ' ';
    const glyph = LED_FONT_5X7[ch] ?? LED_FONT_5X7[ch.toUpperCase()] ?? FALLBACK_GLYPH;
    const gx0 = startX + c * stride;

    for (let row = 0; row < 7; row++) {
      const mask = glyph[row] ?? 0;
      for (let col = 0; col < 5; col++) {
        if ((mask & (1 << (4 - col))) === 0) continue;
        const px = gx0 + col;
        if (px < 1 || px >= width - 1) continue;
        for (let sy = 0; sy < scaleY; sy++) {
          const topDownY = startY + row * scaleY + sy;
          if (topDownY < 1 || topDownY >= height - 1) continue;
          const texY = height - 1 - topDownY;
          const idx = (texY * width + px) * 4;
          data[idx] = fgR;
          data[idx + 1] = fgG;
          data[idx + 2] = fgB;
          data[idx + 3] = 255;
        }
      }
    }
  }
}

function sanitizeDt(dtS: number): number {
  if (!Number.isFinite(dtS) || dtS <= 0) return 0;
  return Math.min(dtS, 0.25);
}

function normalizePhase(phase: SprintGatePhase | undefined): SprintGatePhase {
  if (phase === 'running' || phase === 'finished') return phase;
  return 'idle';
}

export interface HubMovementCourseView {
  readonly group: THREE.Group;
  readonly stripsMesh: THREE.InstancedMesh;
  readonly bollardsMesh: THREE.InstancedMesh;
  readonly gatePylonsMesh: THREE.InstancedMesh;
  readonly gateBeamsMesh: THREE.InstancedMesh;
  readonly curbsMesh: THREE.InstancedMesh;
  readonly ledBoardGroup: THREE.Group;
  readonly ledHousingMesh: THREE.Mesh;
  readonly ledScreenMesh: THREE.Mesh;
  readonly ledTexture: THREE.DataTexture;
  sync(sprintState: SprintGateState | null | undefined, dtS?: number): void;
  drawCallEstimate(): number;
  dispose(): void;
}

/**
 * Creates the Outpost-04 Locomotion & Dodge Course 3D View aligned with `DEFAULT_SPRINT_ZONES`.
 */
export function createHubMovementCourseView(parent?: THREE.Object3D): HubMovementCourseView {
  const group = new THREE.Group();
  group.name = 'hub_movement_course';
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

  // Shared animation & gate color uniforms updated in-place by sync().
  const uTime = uniform(0);
  const uEntryGateColor = uniform(new THREE.Color(SPRINT_GATE_PHASE_COLORS.idle.entry));
  const uExitGateColor = uniform(new THREE.Color(SPRINT_GATE_PHASE_COLORS.idle.exit));
  const uBeamPulseRate = uniform(1.8);

  // Scratch math objects used strictly at build time & color updates (zero per-frame allocs).
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const scratchColor = new THREE.Color();

  // ---------------------------------------------------------------------------
  // 1. Traction Surface Strips (1 InstancedMesh draw call, 4 strips)
  // ---------------------------------------------------------------------------
  const stripCount = DEFAULT_SPRINT_ZONES.length;
  const stripGeo = trackGeo(new THREE.BoxGeometry(1, 0.024, 1));
  const stripKindAttr = new THREE.InstancedBufferAttribute(new Float32Array(stripCount), 1);
  const stripColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(stripCount * 3), 3);
  const stripActiveAttr = new THREE.InstancedBufferAttribute(new Float32Array(stripCount), 1);
  stripActiveAttr.setUsage(THREE.DynamicDrawUsage);

  stripGeo.setAttribute('aSurfaceKind', stripKindAttr);
  stripGeo.setAttribute('aAccentColor', stripColorAttr);
  stripGeo.setAttribute('aActive', stripActiveAttr);

  const aSurfaceKind = attribute('aSurfaceKind', 'float');
  const aAccentColor = attribute('aAccentColor', 'vec3');
  const aActive = attribute('aActive', 'float');

  const isConcrete = step(aSurfaceKind, 0.5);
  const isWetAsphalt = step(0.5, aSurfaceKind).mul(step(aSurfaceKind, 1.5));
  const isCyanPaint = step(1.5, aSurfaceKind).mul(step(aSurfaceKind, 2.5));
  const isFerrofluid = step(2.5, aSurfaceKind);

  const stripUv = uv();
  const edgeBand = smoothstep(0.87, 0.94, abs(stripUv.y.sub(0.5)).mul(2.0));

  // Concrete expansion joints
  const gridX = step(0.94, fract(stripUv.x.mul(5.0)));
  const gridY = step(0.94, fract(stripUv.y.mul(4.0)));
  const concreteGrid = gridX.max(gridY).mul(0.18);
  const concreteBase = aAccentColor.mul(float(0.32).sub(concreteGrid));

  // Wet asphalt sheen ripples
  const wetRipple = sin(positionWorld.x.mul(3.4).add(positionWorld.z.mul(2.2)))
    .mul(0.5)
    .add(0.5);
  const wetBase = aAccentColor.mul(float(0.45).add(wetRipple.mul(0.18)));

  // Cyan industrial paint directional chevrons
  const chevronPhase = fract(
    stripUv.x
      .mul(4.0)
      .sub(uTime.mul(1.25))
      .add(abs(stripUv.y.sub(0.5)).mul(1.8)),
  );
  const chevronMask = step(0.58, chevronPhase);
  const cyanBase = mix(aAccentColor.mul(0.35), aAccentColor.mul(0.95), chevronMask);

  // Ochre ferrofluid iridescent wave pool
  const ferroWave = sin(positionWorld.x.mul(5.2).add(uTime.mul(2.4)))
    .mul(cos(positionWorld.z.mul(4.6).sub(uTime.mul(1.7))))
    .mul(0.5)
    .add(0.5);
  const ferroBase = mix(vec3(0.08, 0.05, 0.02), aAccentColor.mul(0.85), smoothstep(0.35, 0.88, ferroWave));

  const stripBaseColor = concreteBase
    .mul(isConcrete)
    .add(wetBase.mul(isWetAsphalt))
    .add(cyanBase.mul(isCyanPaint))
    .add(ferroBase.mul(isFerrofluid));

  const stripFinalColor = mix(stripBaseColor, aAccentColor.mul(1.15), edgeBand.mul(0.75));
  const stripRoughness = float(0.92)
    .mul(isConcrete)
    .add(float(0.22).sub(wetRipple.mul(0.08)).mul(isWetAsphalt))
    .add(float(0.18).mul(isCyanPaint))
    .add(float(0.12).mul(isFerrofluid));
  const stripMetalness = float(0.05)
    .mul(isConcrete)
    .add(float(0.18).mul(isWetAsphalt))
    .add(float(0.24).mul(isCyanPaint))
    .add(float(0.82).mul(isFerrofluid));
  const stripEmissive = aAccentColor.mul(
    edgeBand
      .mul(0.45)
      .add(chevronMask.mul(isCyanPaint).mul(0.55))
      .add(smoothstep(0.55, 0.95, ferroWave).mul(isFerrofluid).mul(0.48))
      .add(aActive.mul(0.5)),
  );

  const stripsMat = trackMat(new THREE.MeshStandardNodeMaterial());
  stripsMat.name = 'hub_course_traction_strips_mat';
  stripsMat.colorNode = vec4(stripFinalColor, 1);
  stripsMat.roughnessNode = stripRoughness;
  stripsMat.metalnessNode = stripMetalness;
  stripsMat.emissiveNode = stripEmissive;

  const stripsMesh = new THREE.InstancedMesh(stripGeo, stripsMat, stripCount);
  stripsMesh.name = 'hub_course_traction_strips';
  stripsMesh.receiveShadow = true;
  stripsMesh.castShadow = false;
  stripsMesh.userData.surfaceKindAttr = stripKindAttr;
  stripsMesh.userData.activeAttr = stripActiveAttr;

  quat.identity();
  DEFAULT_SPRINT_ZONES.forEach((zone, idx) => {
    const width = zone.bounds.maxX - zone.bounds.minX;
    const depth = zone.bounds.maxZ - zone.bounds.minZ;
    const cx = (zone.bounds.minX + zone.bounds.maxX) * 0.5;
    const cz = (zone.bounds.minZ + zone.bounds.maxZ) * 0.5;

    pos.set(cx, 0.014, cz);
    scl.set(width, 1, depth);
    mat4.compose(pos, quat, scl);
    stripsMesh.setMatrixAt(idx, mat4);

    scratchColor.setHex(TRACTION_SURFACE_META[zone.surface].accentHex);
    stripColorAttr.setXYZ(idx, scratchColor.r, scratchColor.g, scratchColor.b);
    stripKindAttr.setX(idx, SURFACE_KIND_INDEX[zone.surface]);
    stripActiveAttr.setX(idx, 0);
  });
  stripsMesh.instanceMatrix.needsUpdate = true;
  stripsMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 2. Angled Hex-Bollard Slalom Posts (1 InstancedMesh draw call)
  // ---------------------------------------------------------------------------
  const bollardCount = COURSE_BOLLARD_SPECS.length;
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.05, 6));
  const bollardUv = uv();
  const collarMask = step(0.68, bollardUv.y).mul(step(bollardUv.y, 0.9));
  const hazardStripe = step(0.5, fract(bollardUv.x.mul(6.0).add(bollardUv.y.mul(8.0))));
  const hazardMask = collarMask.mul(hazardStripe);

  const bollardMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.44,
      metalness: 0.72,
    }),
  );
  bollardMat.name = 'hub_course_hex_bollards_mat';
  bollardMat.colorNode = vec4(mix(vec3(0.11, 0.13, 0.17), vec3(0.96, 0.68, 0.18), hazardMask), 1);
  bollardMat.emissiveNode = vec3(0.96, 0.56, 0.14).mul(hazardMask.mul(0.32));

  const bollardsMesh = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardCount);
  bollardsMesh.name = 'hub_course_slalom_bollards';
  bollardsMesh.castShadow = true;
  bollardsMesh.receiveShadow = true;

  scl.set(1, 1, 1);
  COURSE_BOLLARD_SPECS.forEach((spec, idx) => {
    euler.set(spec.tiltRad * 0.5, spec.yawRad, spec.tiltRad, 'YXZ');
    quat.setFromEuler(euler);
    pos.set(spec.x, 0.525, spec.z);
    mat4.compose(pos, quat, scl);
    bollardsMesh.setMatrixAt(idx, mat4);
  });
  bollardsMesh.instanceMatrix.needsUpdate = true;
  bollardsMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 3. Entry & Exit Laser Gate Pylons (1 InstancedMesh draw call, 4 pylons)
  // ---------------------------------------------------------------------------
  const pylonCount = 4;
  const pylonGeo = trackGeo(new THREE.BoxGeometry(0.28, 2.3, 0.3));
  const pylonRoleAttr = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 1, 1]), 1);
  pylonGeo.setAttribute('aGateRole', pylonRoleAttr);

  const aPylonRole = attribute('aGateRole', 'float');
  const pylonUv = uv();
  const pylonStripMask = step(0.34, pylonUv.x)
    .mul(step(pylonUv.x, 0.66))
    .mul(step(0.08, pylonUv.y))
    .mul(step(pylonUv.y, 0.92));
  const pylonPhaseColor = mix(uEntryGateColor, uExitGateColor, aPylonRole);

  const pylonMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.4,
      metalness: 0.78,
    }),
  );
  pylonMat.name = 'hub_course_gate_pylons_mat';
  pylonMat.colorNode = vec4(mix(vec3(0.09, 0.11, 0.14), pylonPhaseColor, pylonStripMask), 1);
  pylonMat.emissiveNode = pylonPhaseColor.mul(pylonStripMask.mul(1.85));

  const gatePylonsMesh = new THREE.InstancedMesh(pylonGeo, pylonMat, pylonCount);
  gatePylonsMesh.name = 'hub_course_gate_pylons';
  gatePylonsMesh.castShadow = true;
  gatePylonsMesh.receiveShadow = true;
  gatePylonsMesh.userData.entryColorUniform = uEntryGateColor;
  gatePylonsMesh.userData.exitColorUniform = uExitGateColor;

  const entryX =
    (DEFAULT_SPRINT_GATE_CONFIG.entryGate.minX + DEFAULT_SPRINT_GATE_CONFIG.entryGate.maxX) * 0.5;
  const exitX = (DEFAULT_SPRINT_GATE_CONFIG.exitGate.minX + DEFAULT_SPRINT_GATE_CONFIG.exitGate.maxX) * 0.5;
  const northZ = DEFAULT_SPRINT_GATE_CONFIG.entryGate.minZ - 0.18;
  const southZ = DEFAULT_SPRINT_GATE_CONFIG.entryGate.maxZ + 0.18;

  const pylonPositions: readonly (readonly [number, number])[] = [
    [entryX, northZ],
    [entryX, southZ],
    [exitX, northZ],
    [exitX, southZ],
  ];
  quat.identity();
  scl.set(1, 1, 1);
  pylonPositions.forEach(([px, pz], idx) => {
    pos.set(px, 1.15, pz);
    mat4.compose(pos, quat, scl);
    gatePylonsMesh.setMatrixAt(idx, mat4);
  });
  gatePylonsMesh.instanceMatrix.needsUpdate = true;
  gatePylonsMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 4. Entry & Exit Laser Gate Beams (1 InstancedMesh draw call, 6 beams)
  // ---------------------------------------------------------------------------
  const beamSpanZ = southZ - northZ;
  const beamCenterZ = (northZ + southZ) * 0.5;
  const beamHeights = [0.45, 1.05, 1.65] as const;
  const beamCount = beamHeights.length * 2;
  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, beamSpanZ, 8));
  beamGeo.rotateX(Math.PI / 2);

  const beamRoleAttr = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1]), 1);
  beamGeo.setAttribute('aGateRole', beamRoleAttr);
  const aBeamRole = attribute('aGateRole', 'float');
  const beamColor = mix(uEntryGateColor, uExitGateColor, aBeamRole);
  const beamPulse = sin(uTime.mul(uBeamPulseRate).add(uv().y.mul(6.28318)))
    .mul(0.24)
    .add(0.95);

  const beamMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beamMat.name = 'hub_course_gate_beams_mat';
  beamMat.colorNode = vec4(beamColor.mul(beamPulse).mul(1.5), 0.72);

  const gateBeamsMesh = new THREE.InstancedMesh(beamGeo, beamMat, beamCount);
  gateBeamsMesh.name = 'hub_course_gate_beams';
  gateBeamsMesh.renderOrder = 3;

  quat.identity();
  scl.set(1, 1, 1);
  beamHeights.forEach((by, hIdx) => {
    pos.set(entryX, by, beamCenterZ);
    mat4.compose(pos, quat, scl);
    gateBeamsMesh.setMatrixAt(hIdx, mat4);

    pos.set(exitX, by, beamCenterZ);
    mat4.compose(pos, quat, scl);
    gateBeamsMesh.setMatrixAt(beamHeights.length + hIdx, mat4);
  });
  gateBeamsMesh.instanceMatrix.needsUpdate = true;
  gateBeamsMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 5. Industrial Perimeter Curbs, Gantry Crossbars & LED Stanchion (1 InstancedMesh)
  // ---------------------------------------------------------------------------
  const curbGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const frameMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x1a1f27,
      roughness: 0.56,
      metalness: 0.78,
    }),
  );
  frameMat.name = 'hub_course_steel_frame_mat';

  const curbTransforms: readonly {
    readonly pos: readonly [number, number, number];
    readonly scl: readonly [number, number, number];
    readonly rotY?: number;
  }[] = [
    // North & south perimeter lane curb rails
    { pos: [21, 0.06, 11.72], scl: [22.2, 0.12, 0.14] },
    { pos: [21, 0.06, 16.28], scl: [22.2, 0.12, 0.14] },
    // Entry & exit overhead gantry crossbars
    { pos: [entryX, 2.34, beamCenterZ], scl: [0.32, 0.18, beamSpanZ + 0.36] },
    { pos: [exitX, 2.34, beamCenterZ], scl: [0.32, 0.18, beamSpanZ + 0.36] },
    // Wall LED board mounting stanchion beside the finish gate
    { pos: [31.6, 0.85, 11.15], scl: [0.22, 1.7, 0.22], rotY: -0.32 },
  ];

  const curbsMesh = new THREE.InstancedMesh(curbGeo, frameMat, curbTransforms.length);
  curbsMesh.name = 'hub_course_perimeter_curbs';
  curbsMesh.castShadow = true;
  curbsMesh.receiveShadow = true;

  curbTransforms.forEach((cfg, idx) => {
    euler.set(0, cfg.rotY ?? 0, 0);
    quat.setFromEuler(euler);
    pos.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    scl.set(cfg.scl[0], cfg.scl[1], cfg.scl[2]);
    mat4.compose(pos, quat, scl);
    curbsMesh.setMatrixAt(idx, mat4);
  });
  curbsMesh.instanceMatrix.needsUpdate = true;
  curbsMesh.computeBoundingSphere();

  // ---------------------------------------------------------------------------
  // 6. Wall LED Best-Tick Board (Housing Mesh + DataTexture Screen Mesh)
  // ---------------------------------------------------------------------------
  const ledBoardGroup = new THREE.Group();
  ledBoardGroup.name = 'hub_course_led_board';
  ledBoardGroup.position.set(31.6, 2.02, 11.15);
  ledBoardGroup.rotation.y = -0.32;

  const ledHousingGeo = trackGeo(new THREE.BoxGeometry(2.76, 0.9, 0.14));
  const ledHousingMesh = new THREE.Mesh(ledHousingGeo, frameMat);
  ledHousingMesh.name = 'hub_course_led_housing';
  ledHousingMesh.castShadow = true;
  ledHousingMesh.receiveShadow = true;

  const ledData = new Uint8Array(LED_TEXTURE_WIDTH * LED_TEXTURE_HEIGHT * 4);
  const ledTexture = new THREE.DataTexture(
    ledData,
    LED_TEXTURE_WIDTH,
    LED_TEXTURE_HEIGHT,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  ledTexture.name = 'hub_course_led_board_tex';
  ledTexture.colorSpace = THREE.SRGBColorSpace;
  ledTexture.magFilter = THREE.NearestFilter;
  ledTexture.minFilter = THREE.LinearFilter;
  ledTexture.generateMipmaps = false;
  ledTexture.flipY = false;

  const ledUv = uv();
  const ledSample = texture(ledTexture, ledUv);
  const ledPixelGrid = smoothstep(
    0.05,
    0.22,
    abs(fract(ledUv.x.mul(LED_TEXTURE_WIDTH)).sub(0.5)).max(
      abs(fract(ledUv.y.mul(LED_TEXTURE_HEIGHT)).sub(0.5)),
    ),
  );
  const ledDotMask = float(1.0).sub(ledPixelGrid.mul(0.22));

  const ledScreenMat = trackMat(new THREE.MeshBasicNodeMaterial());
  ledScreenMat.name = 'hub_course_led_screen_mat';
  ledScreenMat.colorNode = vec4(ledSample.rgb.mul(ledDotMask).mul(1.35), 1);

  const ledScreenGeo = trackGeo(new THREE.PlaneGeometry(2.52, 0.66));
  const ledScreenMesh = new THREE.Mesh(ledScreenGeo, ledScreenMat);
  ledScreenMesh.name = 'hub_course_led_screen';
  ledScreenMesh.position.set(0, 0, 0.075);

  ledBoardGroup.add(ledHousingMesh, ledScreenMesh);

  group.add(stripsMesh, bollardsMesh, gatePylonsMesh, gateBeamsMesh, curbsMesh, ledBoardGroup);

  // Sync state tracking (primitives only — zero per-frame allocations)
  let elapsedS = 0;
  let lastPhase: SprintGatePhase | null = null;
  let lastActiveSurface: TractionSurfaceId | null | undefined;
  let lastLedText: string | null = null;
  let lastLedHighlight: boolean | null = null;
  let disposed = false;

  const sync = (sprintState: SprintGateState | null | undefined, dtS?: number): void => {
    if (disposed) return;

    if (dtS !== undefined) {
      elapsedS += sanitizeDt(dtS);
      uTime.value = elapsedS;
    } else {
      uTime.value = (sprintState?.tick ?? 0) / 60;
    }

    const phase = normalizePhase(sprintState?.phase);
    const activeSurface = sprintState?.activeSurface ?? null;
    const ledText = sprintState?.ledDisplayText ?? formatSprintLedText(null);
    const hasBest = sprintState?.bestTicks !== null && sprintState?.bestTicks !== undefined;
    const ledHighlight = phase === 'finished' && hasBest;

    if (phase !== lastPhase) {
      const palette = SPRINT_GATE_PHASE_COLORS[phase];
      scratchColor.setHex(palette.entry);
      uEntryGateColor.value.copy(scratchColor);
      scratchColor.setHex(palette.exit);
      uExitGateColor.value.copy(scratchColor);
      uBeamPulseRate.value = phase === 'running' ? 7.5 : phase === 'finished' ? 4.2 : 1.8;

      gatePylonsMesh.userData.phase = phase;
      gatePylonsMesh.userData.entryColorHex = palette.entry;
      gatePylonsMesh.userData.exitColorHex = palette.exit;
      gateBeamsMesh.userData.phase = phase;
      gateBeamsMesh.userData.entryColorHex = palette.entry;
      gateBeamsMesh.userData.exitColorHex = palette.exit;
      lastPhase = phase;
    }

    if (activeSurface !== lastActiveSurface) {
      for (let i = 0; i < stripCount; i++) {
        const zone = DEFAULT_SPRINT_ZONES[i];
        stripActiveAttr.setX(i, zone && zone.surface === activeSurface ? 1.0 : 0.0);
      }
      stripActiveAttr.needsUpdate = true;
      lastActiveSurface = activeSurface;
    }

    if (ledText !== lastLedText || ledHighlight !== lastLedHighlight) {
      let fgR = 70;
      let fgG = 195;
      let fgB = 215;
      if (ledHighlight) {
        fgR = 46;
        fgG = 255;
        fgB = 158;
      } else if (hasBest) {
        fgR = 255;
        fgG = 179;
        fgB = 71;
      }
      renderLedMatrix(ledData, LED_TEXTURE_WIDTH, LED_TEXTURE_HEIGHT, ledText, fgR, fgG, fgB);
      ledTexture.needsUpdate = true;
      ledScreenMesh.userData.ledDisplayText = ledText;
      ledScreenMesh.userData.renderCount =
        ((ledScreenMesh.userData.renderCount as number | undefined) ?? 0) + 1;
      lastLedText = ledText;
      lastLedHighlight = ledHighlight;
    }

    group.userData.phase = phase;
    group.userData.activeSurface = activeSurface;
    group.userData.ledDisplayText = ledText;
    group.userData.bestTicks = sprintState?.bestTicks ?? null;
  };

  // Initialize default idle state immediately so buffers and metadata are coherent on creation.
  sync(undefined);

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
    ledTexture.dispose();
    ledBoardGroup.clear();
    group.clear();
  };

  return {
    group,
    stripsMesh,
    bollardsMesh,
    gatePylonsMesh,
    gateBeamsMesh,
    curbsMesh,
    ledBoardGroup,
    ledHousingMesh,
    ledScreenMesh,
    ledTexture,
    sync,
    drawCallEstimate,
    dispose,
  };
}
