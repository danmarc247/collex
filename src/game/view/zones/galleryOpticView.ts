/**
 * Sector III Gallery & Optic Combat Zones WebGPU/TSL view (`src/game/view/zones/galleryOpticView.ts`).
 *
 * Strictly read-only view sync over pure simulation states:
 *  - `polarized_prism`: mirror-floor reflective PBR material (`roughness: 0.05`, `metalness: 0.95`),
 *    TSL crystal refraction prism nodes (`MeshPhysicalNodeMaterial` WebGL 2 fallback safe),
 *    and instanced laser beam render meshes driven by `LaserBeamSegment[]`.
 *  - `triptych_monolith`: 3 alignment monolith pillars + synchronized light-wall gate barrier.
 *  - `bloom_gallery` (optional): bio-luminescent canopy arches & refractive optic flora.
 *
 * Uses `three/webgpu` and `three/tsl` exclusively (zero bare `three`, zero `ShaderMaterial`, zero GLSL).
 * Pre-allocates geometry/instance pools once at creation and disposes cleanly with zero GPU leaks.
 */
import {
  abs,
  clamp,
  color,
  dot,
  float,
  instancedDynamicBufferAttribute,
  max,
  mix,
  normalView,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createDisposalBag } from '../../../engine/disposalBag';
import { freezeStaticSubtree } from '../../../engine/freezeStatic';
import {
  type BloomGalleryLayout,
  type LaserPrismSystemState,
  MIRROR_FLOOR_PHYSICS,
  POLARIZED_PRISM_FLOOR_MATERIAL,
  TRIPTYCH_MONOLITH_IDS,
  type TriptychMonolithZoneState,
} from '../../../sim/systems';

const MAX_OPTIC_EMISSIVE = 2.8;
const DEFAULT_MAX_LASER_BEAMS = 48;
const DEFAULT_MAX_PRISMS = 16;
const DEFAULT_MAX_EMITTERS = 12;
const DEFAULT_BEAM_HEIGHT_Y = 1.15;

const tmpStart = new THREE.Vector3();
const tmpEnd = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpPos = new THREE.Vector3();
const tmpUp = new THREE.Vector3(0, 1, 0);
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const tmpMatrix = new THREE.Matrix4();
const oneScale = new THREE.Vector3(1, 1, 1);

function makeGroup(name: string, visible = false): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.visible = visible;
  return g;
}

function flushInstances(mesh: THREE.InstancedMesh, count: number, dirty: boolean): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (!dirty || count <= 0) return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = true;
}

function setRow(
  buf: Float64Array,
  o: number,
  force: boolean,
  a: number,
  b: number,
  c?: number,
  d?: number,
  e?: number,
): boolean {
  if (
    !force &&
    buf[o] === a &&
    buf[o + 1] === b &&
    (c === undefined || buf[o + 2] === c) &&
    (d === undefined || buf[o + 3] === d) &&
    (e === undefined || buf[o + 4] === e)
  ) {
    return false;
  }
  buf[o] = a;
  buf[o + 1] = b;
  if (c !== undefined) buf[o + 2] = c;
  if (d !== undefined) buf[o + 3] = d;
  if (e !== undefined) buf[o + 4] = e;
  return true;
}

export interface MirrorFloorMaterialOptions {
  readonly baseHex?: number;
  readonly gridAccentHex?: number;
  readonly name?: string;
}

export interface CrystalRefractionMaterialOptions {
  readonly baseHex?: number;
  readonly rimCyanHex?: number;
  readonly rimMagentaHex?: number;
  readonly ior?: number;
  readonly name?: string;
}

export interface GalleryOpticViewOptions {
  readonly floorWidth?: number;
  readonly floorDepth?: number;
  readonly maxLaserBeams?: number;
  readonly maxPrisms?: number;
  readonly maxEmitters?: number;
  readonly beamHeightY?: number;
  readonly gatePosition?: readonly [number, number];
  readonly bloomLayout?: BloomGalleryLayout;
}

export interface GalleryOpticView {
  readonly group: THREE.Group;
  readonly triptychGroup: THREE.Group;
  readonly prismGroup: THREE.Group;
  readonly bloomGroup: THREE.Group;
  readonly mirrorFloorMesh: THREE.Mesh;
  readonly mirrorFloorMaterial: THREE.MeshStandardNodeMaterial;
  readonly crystalMaterial: THREE.MeshPhysicalNodeMaterial;
  readonly laserBeamMesh: THREE.InstancedMesh;
  readonly lightWallGateMesh: THREE.Mesh;
  getActiveBeamCount(): number;
  updateBloom(layout: BloomGalleryLayout, timeSec: number): void;
  updateTriptych(state: TriptychMonolithZoneState, timeSec: number): void;
  updatePrism(state: LaserPrismSystemState, timeSec: number): void;
  dispose(): void;
}

/**
 * Creates the `polarized_prism` mirror-floor reflective PBR material aligned with
 * `MIRROR_FLOOR_PHYSICS` / `POLARIZED_PRISM_FLOOR_MATERIAL` (`roughness: 0.05`, `metalness: 0.95`).
 */
export function createMirrorFloorMaterial(
  options: MirrorFloorMaterialOptions = {},
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: options.baseHex ?? 0x101322,
    roughness: POLARIZED_PRISM_FLOOR_MATERIAL.roughness,
    metalness: POLARIZED_PRISM_FLOOR_MATERIAL.metalness,
  });
  mat.name = options.name ?? 'polarized_prism_mirror_floor_mat';
  const gridX = abs(sin(positionWorld.x.mul(Math.PI * 0.5)));
  const gridZ = abs(sin(positionWorld.z.mul(Math.PI * 0.5)));
  const seam = smoothstep(0.965, 1.0, max(gridX, gridZ));
  const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1);
  const fresnel = pow(max(float(0.0001), float(1).sub(ndotv)), 3.0);
  const baseCol = color(options.baseHex ?? 0x101322);
  const accentCol = color(options.gridAccentHex ?? 0x05d9e8);
  mat.colorNode = vec4(mix(baseCol, accentCol, seam.mul(0.22).add(fresnel.mul(0.18))), float(1));
  mat.emissiveNode = accentCol
    .mul(seam.mul(0.18).add(fresnel.mul(0.12)))
    .min(vec3(MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE));
  mat.roughness = MIRROR_FLOOR_PHYSICS.roughness;
  mat.metalness = MIRROR_FLOOR_PHYSICS.metalness;
  return mat;
}

/**
 * Creates a TSL crystal refraction / prismatic Fresnel sheen material safe on both
 * WebGPU and WebGL 2 fallback backends.
 */
export function createCrystalRefractionMaterial(
  uTime: THREE.UniformNode<'float', number>,
  options: CrystalRefractionMaterialOptions = {},
): THREE.MeshPhysicalNodeMaterial {
  const mat = new THREE.MeshPhysicalNodeMaterial({
    color: options.baseHex ?? 0x26325a,
    roughness: 0.08,
    metalness: 0.15,
    ior: options.ior ?? 1.66,
    transparent: true,
    opacity: 0.86,
  });
  mat.name = options.name ?? 'gallery_crystal_refraction_mat';
  const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1);
  const fresnel = pow(max(float(0.0001), float(1).sub(ndotv)), 2.4);
  const dispersionPhase = sin(positionWorld.y.mul(4.5).add(uTime.mul(2.4)))
    .mul(0.5)
    .add(0.5);
  const baseCol = color(options.baseHex ?? 0x26325a);
  const spectralRim = mix(
    color(options.rimCyanHex ?? 0x05d9e8),
    color(options.rimMagentaHex ?? 0xff2a6d),
    dispersionPhase,
  );
  mat.colorNode = vec4(mix(baseCol, spectralRim, fresnel.mul(0.75).add(0.12)), float(0.86));
  mat.emissiveNode = spectralRim
    .mul(fresnel.mul(1.25).add(0.2))
    .min(vec3(MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE));
  return mat;
}

function createMonolithCoreMaterial(
  uTime: THREE.UniformNode<'float', number>,
  alignedAttr: THREE.InstancedBufferAttribute,
  pulseAttr: THREE.InstancedBufferAttribute,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.2, metalness: 0.35 });
  mat.name = 'triptych_monolith_core_mat';
  const alignedNode = instancedDynamicBufferAttribute<'float'>(alignedAttr, 'float');
  const pulseNode = instancedDynamicBufferAttribute<'float'>(pulseAttr, 'float');
  const wave = sin(uv().y.mul(12.0).sub(uTime.mul(4.0)))
    .mul(0.2)
    .add(0.8);
  const activeCol = mix(color(0x3a255e), color(0xffc857), clamp(alignedNode, 0, 1));
  mat.colorNode = vec4(activeCol, float(1));
  mat.emissiveNode = activeCol
    .mul(wave)
    .mul(clamp(pulseNode, 0.2, 1.5))
    .mul(float(0.35).add(clamp(alignedNode, 0, 1).mul(1.15)))
    .min(vec3(MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE));
  return mat;
}

function createLightWallBarrierMaterial(
  uTime: THREE.UniformNode<'float', number>,
  uOpenProgress: THREE.UniformNode<'float', number>,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.14,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  mat.name = 'triptych_light_wall_barrier_mat';
  const scan = sin(uv().y.mul(28.0).add(uTime.mul(6.0)))
    .mul(0.2)
    .add(0.8);
  const closedFactor = clamp(float(1).sub(uOpenProgress), 0, 1);
  const wallColor = mix(color(0x9d4edd), color(0xffc857), scan.mul(0.4));
  const alpha = clamp(closedFactor.mul(0.72).mul(scan), 0, 0.85);
  mat.colorNode = vec4(wallColor, alpha);
  mat.emissiveNode = wallColor
    .mul(closedFactor)
    .mul(scan)
    .mul(1.35)
    .min(vec3(MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE));
  mat.opacityNode = alpha;
  return mat;
}

function createLaserBeamMaterial(uTime: THREE.UniformNode<'float', number>): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial({
    color: 0xff2a6d,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  mat.name = 'polarized_prism_laser_beam_mat';
  const shimmer = sin(uv().y.mul(18.0).sub(uTime.mul(16.0)))
    .mul(0.18)
    .add(0.92);
  mat.colorNode = vec4(mix(color(0xff2a6d), color(0x05d9e8), float(0.28)).mul(shimmer), float(0.92));
  return mat;
}

/** Builds the Sector III Gallery & Optic combat zone view (`bloom_gallery`, `triptych_monolith`, `polarized_prism`). */
export function createGalleryOpticView(options: GalleryOpticViewOptions = {}): GalleryOpticView {
  const floorWidth = options.floorWidth ?? 40;
  const floorDepth = options.floorDepth ?? 32;
  const maxLaserBeams = Math.max(1, Math.floor(options.maxLaserBeams ?? DEFAULT_MAX_LASER_BEAMS));
  const maxPrisms = Math.max(1, Math.floor(options.maxPrisms ?? DEFAULT_MAX_PRISMS));
  const maxEmitters = Math.max(1, Math.floor(options.maxEmitters ?? DEFAULT_MAX_EMITTERS));
  const beamHeightY = options.beamHeightY ?? DEFAULT_BEAM_HEIGHT_Y;
  const gatePos = options.gatePosition ?? ([22, 6] as const);

  const group = makeGroup('gallery_optic_view', true);
  const triptychGroup = makeGroup('triptych_monolith_group');
  const prismGroup = makeGroup('polarized_prism_group');
  const bloomGroup = makeGroup('bloom_gallery_group');
  group.add(triptychGroup, prismGroup, bloomGroup);

  const uTime = uniform(0);
  const bag = createDisposalBag();
  bag.instancesUnder(group);
  const stdMat = (name: string, colorHex: number, roughness: number, metalness: number) => {
    const m = bag.material(new THREE.MeshStandardNodeMaterial({ color: colorHex, roughness, metalness }));
    m.name = name;
    return m;
  };
  const pool = (
    parent: THREE.Object3D,
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cap: number,
    order = 0,
  ) => {
    const mesh = bag.instanced(new THREE.InstancedMesh(geo, mat, cap));
    mesh.name = name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    if (order) mesh.renderOrder = order;
    parent.add(mesh);
    return mesh;
  };

  // 1. POLARIZED PRISM — Mirror Floor, Instanced Crystal Prisms, Emitters & Laser Beams
  const mirrorFloorGeo = bag.geometry(new THREE.PlaneGeometry(floorWidth, floorDepth));
  mirrorFloorGeo.rotateX(-Math.PI / 2);
  const mirrorFloorMaterial = bag.material(createMirrorFloorMaterial());
  const mirrorFloorMesh = new THREE.Mesh(mirrorFloorGeo, mirrorFloorMaterial);
  mirrorFloorMesh.name = 'polarized_prism_mirror_floor';
  mirrorFloorMesh.position.set(floorWidth * 0.5, 0, floorDepth * 0.5);
  mirrorFloorMesh.receiveShadow = true;
  mirrorFloorMesh.userData.dynamicMatrix = true; // galleryLevelView repositions onto arena polygon
  prismGroup.add(mirrorFloorMesh);

  const crystalMaterial = bag.material(createCrystalRefractionMaterial(uTime));
  const crystalGeo = bag.geometry(new THREE.OctahedronGeometry(1.0, 0));
  const pedGeo = bag.geometry(new THREE.CylinderGeometry(0.62, 0.78, 0.45, 6));
  const pedMat = stdMat('polarized_prism_pedestal_mat', 0x181a2c, 0.35, 0.78);
  const pedestalsMesh = pool(prismGroup, 'polarized_prism_pedestals', pedGeo, pedMat, maxPrisms);
  const crystalsMesh = pool(prismGroup, 'polarized_prism_crystals', crystalGeo, crystalMaterial, maxPrisms);
  const emGeo = bag.geometry(new THREE.CylinderGeometry(0.32, 0.42, 1.35, 8));
  const emMat = stdMat('polarized_prism_emitter_mat', 0x222036, 0.32, 0.85);
  const emittersMesh = pool(prismGroup, 'polarized_prism_emitters', emGeo, emMat, maxEmitters);
  const beamGeo = bag.geometry(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true));
  const beamMat = bag.material(createLaserBeamMaterial(uTime));
  const laserBeamMesh = pool(prismGroup, 'polarized_prism_laser_beams', beamGeo, beamMat, maxLaserBeams, 4);

  // 2. TRIPTYCH MONOLITH — Instanced Alignment Pillars, Cores & Synchronized Light-Wall Gate
  const mCount = TRIPTYCH_MONOLITH_IDS.length;
  const mBodyGeo = bag.geometry(new THREE.BoxGeometry(1.3, 4.6, 0.85));
  const mCoreGeo = bag.geometry(new THREE.BoxGeometry(0.32, 3.8, 0.92));
  const mStoneMat = stdMat('triptych_monolith_stone_mat', 0x1a1628, 0.52, 0.45);
  const mBodiesMesh = pool(triptychGroup, 'triptych_monolith_bodies', mBodyGeo, mStoneMat, mCount);

  const mAlignedArr = new Float32Array(mCount);
  const mPulseArr = new Float32Array(mCount).fill(0.25);
  const mAlignedAttr = new THREE.InstancedBufferAttribute(mAlignedArr, 1);
  const mPulseAttr = new THREE.InstancedBufferAttribute(mPulseArr, 1);
  const mCoreMat = bag.material(createMonolithCoreMaterial(uTime, mAlignedAttr, mPulseAttr));
  const mCoresMesh = pool(triptychGroup, 'triptych_monolith_cores', mCoreGeo, mCoreMat, mCount);
  mCoresMesh.userData.alignedAttr = mAlignedAttr;
  mCoresMesh.userData.pulseAttr = mPulseAttr;

  const gatePylonGeo = bag.geometry(new THREE.BoxGeometry(0.7, 4.2, 0.7));
  const gateBarrierGeo = bag.geometry(new THREE.PlaneGeometry(7.2, 3.8));
  const uGateOpenProgress = uniform(0);
  const gateBarrierMat = bag.material(createLightWallBarrierMaterial(uTime, uGateOpenProgress));

  const gateRoot = makeGroup('triptych_light_wall_gate_root', true);
  gateRoot.position.set(gatePos[0], 0, gatePos[1]);
  const gatePylonsMesh = bag.instanced(new THREE.InstancedMesh(gatePylonGeo, mStoneMat, 2));
  gatePylonsMesh.name = 'triptych_gate_pylons';
  gatePylonsMesh.setMatrixAt(0, tmpMatrix.makeTranslation(-3.95, 2.1, 0));
  gatePylonsMesh.setMatrixAt(1, tmpMatrix.makeTranslation(3.95, 2.1, 0));
  gatePylonsMesh.instanceMatrix.needsUpdate = true;

  const lightWallGateMesh = new THREE.Mesh(gateBarrierGeo, gateBarrierMat);
  lightWallGateMesh.name = 'triptych_light_wall_barrier';
  lightWallGateMesh.position.set(0, 1.95, 0);
  lightWallGateMesh.renderOrder = 3;
  lightWallGateMesh.userData.dynamicMatrix = true;
  gateRoot.add(gatePylonsMesh, lightWallGateMesh);
  triptychGroup.add(gateRoot);

  // 3. BLOOM GALLERY (instanced flora & canopy arch meshes)
  const floraStemGeo = bag.geometry(new THREE.ConeGeometry(0.55, 1.0, 7));
  const archSpanGeo = bag.geometry(new THREE.TorusGeometry(0.5, 0.08, 8, 20, Math.PI));
  let bloomBuiltSeed: number | null = null;
  let bloomFloraMesh: THREE.InstancedMesh | null = null;
  let bloomArchMesh: THREE.InstancedMesh | null = null;
  let prevBloomTime = Number.NaN;

  const writeFlora = (mesh: THREE.InstancedMesh, layout: BloomGalleryLayout, timeSec: number): void => {
    const n = Math.min(layout.floraNodes.length, mesh.count);
    for (let i = 0; i < n; i++) {
      const node = layout.floraNodes[i];
      if (!node) continue;
      tmpPos.set(node.x, node.height * 0.5, node.z);
      tmpQuat.setFromAxisAngle(tmpUp, timeSec * 0.35 + node.phaseOffsetRad);
      tmpScale.set(node.radius, node.height, node.radius);
      mesh.setMatrixAt(i, tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));
    }
    flushInstances(mesh, n, true);
  };

  const buildBloomMeshes = (layout: BloomGalleryLayout): void => {
    if (bloomBuiltSeed === layout.seed) return;
    bloomBuiltSeed = layout.seed;
    prevBloomTime = Number.NaN;
    bloomFloraMesh?.dispose();
    bloomArchMesh?.dispose();
    bloomFloraMesh = bloomArchMesh = null;
    bloomGroup.clear();

    if (layout.floraNodes.length > 0) {
      const flora = new THREE.InstancedMesh(floraStemGeo, crystalMaterial, layout.floraNodes.length);
      flora.name = 'bloom_flora_instanced';
      flora.frustumCulled = false;
      writeFlora(flora, layout, 0);
      bloomGroup.add(flora);
      freezeStaticSubtree(flora);
      bloomFloraMesh = flora;
    }
    if (layout.canopyArches.length > 0) {
      const arches = new THREE.InstancedMesh(archSpanGeo, crystalMaterial, layout.canopyArches.length);
      arches.name = 'bloom_arches_instanced';
      arches.frustumCulled = false;
      for (let i = 0; i < layout.canopyArches.length; i++) {
        const arch = layout.canopyArches[i];
        if (!arch) continue;
        tmpPos.set(arch.x, 0, arch.z);
        tmpQuat.setFromAxisAngle(tmpUp, arch.rotationRad);
        tmpScale.set(arch.spanWidth, arch.archHeight, 1.0);
        arches.setMatrixAt(i, tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));
      }
      arches.instanceMatrix.needsUpdate = true;
      bloomGroup.add(arches);
      freezeStaticSubtree(arches);
      bloomArchMesh = arches;
    }
  };

  if (options.bloomLayout) buildBloomMeshes(options.bloomLayout);
  freezeStaticSubtree(group);

  const prevBeam = new Float64Array(maxLaserBeams * 5).fill(Number.NaN);
  const prevEm = new Float64Array(maxEmitters * 3).fill(Number.NaN);
  const prevPrism = new Float64Array(maxPrisms * 4).fill(Number.NaN);
  const prevMono = new Float64Array(mCount * 2).fill(Number.NaN);
  let prevBeamN = -1;
  let prevEmN = -1;
  let prevPrismN = -1;
  let prevMonoN = -1;
  let activeBeamCount = 0;
  let disposed = false;

  const dynamicPools = [laserBeamMesh, pedestalsMesh, crystalsMesh, emittersMesh, mBodiesMesh, mCoresMesh];

  return {
    group,
    triptychGroup,
    prismGroup,
    bloomGroup,
    mirrorFloorMesh,
    mirrorFloorMaterial,
    crystalMaterial,
    laserBeamMesh,
    lightWallGateMesh,
    getActiveBeamCount: () => activeBeamCount,
    updateBloom(layout: BloomGalleryLayout, timeSec: number): void {
      if (disposed) return;
      const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
      uTime.value = safeTime;
      bloomGroup.visible = true;
      buildBloomMeshes(layout);
      if (!bloomFloraMesh || safeTime === prevBloomTime) return;
      prevBloomTime = safeTime;
      writeFlora(bloomFloraMesh, layout, safeTime);
    },
    updateTriptych(state: TriptychMonolithZoneState, timeSec: number): void {
      if (disposed) return;
      uTime.value = Number.isFinite(timeSec) ? timeSec : 0;
      triptychGroup.visible = true;

      let shown = 0;
      let posDirty = false;
      let alignedDirty = false;
      let pulseDirty = false;
      for (let i = 0; i < mCount; i++) {
        const m = state.monoliths.find((item) => item.id === TRIPTYCH_MONOLITH_IDS[i]);
        if (!m) continue;
        const idx = shown++;
        if (setRow(prevMono, idx * 2, idx >= prevMonoN, m.x, m.z)) {
          posDirty = true;
          mBodiesMesh.setMatrixAt(idx, tmpMatrix.makeTranslation(m.x, 2.3, m.z));
          mCoresMesh.setMatrixAt(idx, tmpMatrix.makeTranslation(m.x, 2.35, m.z));
        }
        const alignedVal = m.aligned ? 1.0 : 0.0;
        if (mAlignedArr[idx] !== alignedVal) {
          mAlignedArr[idx] = alignedVal;
          alignedDirty = true;
        }
        if (mPulseArr[idx] !== m.pulseIntensity) {
          mPulseArr[idx] = m.pulseIntensity;
          pulseDirty = true;
        }
      }
      if (shown !== prevMonoN) {
        prevMonoN = shown;
        posDirty = true;
      }
      flushInstances(mBodiesMesh, shown, posDirty);
      flushInstances(mCoresMesh, shown, posDirty);
      if (alignedDirty) mAlignedAttr.needsUpdate = true;
      if (pulseDirty) mPulseAttr.needsUpdate = true;

      const openProgress = Math.max(0, Math.min(1, state.gate.openProgress));
      uGateOpenProgress.value = openProgress;
      lightWallGateMesh.visible = !(state.gate.status === 'open' && !state.gate.blocksPath);
      lightWallGateMesh.scale.set(1, Math.max(0.05, 1 - openProgress), 1);
    },
    updatePrism(state: LaserPrismSystemState, timeSec: number): void {
      if (disposed) return;
      uTime.value = Number.isFinite(timeSec) ? timeSec : 0;
      prismGroup.visible = true;

      let activeEm = 0;
      let emDirty = false;
      for (let i = 0; i < state.emitters.length && activeEm < maxEmitters; i++) {
        const em = state.emitters[i];
        if (!em?.active) continue;
        const idx = activeEm++;
        if (!setRow(prevEm, idx * 3, idx >= prevEmN, em.origin.x, em.origin.z, em.directionRad)) continue;
        emDirty = true;
        tmpPos.set(em.origin.x, 0.675, em.origin.z);
        tmpQuat.setFromAxisAngle(tmpUp, -em.directionRad);
        emittersMesh.setMatrixAt(idx, tmpMatrix.compose(tmpPos, tmpQuat, oneScale));
      }
      if (activeEm !== prevEmN) emDirty = true;
      prevEmN = activeEm;
      flushInstances(emittersMesh, activeEm, emDirty);

      const prismN = Math.min(state.prisms.length, maxPrisms);
      let prismDirty = prismN !== prevPrismN;
      for (let i = 0; i < prismN; i++) {
        const p = state.prisms[i];
        if (!p) continue;
        const r = Math.max(0.3, p.radius);
        if (!setRow(prevPrism, i * 4, i >= prevPrismN, p.position.x, p.position.z, p.normalAngleRad, r))
          continue;
        prismDirty = true;
        pedestalsMesh.setMatrixAt(i, tmpMatrix.makeTranslation(p.position.x, 0.225, p.position.z));
        tmpPos.set(p.position.x, beamHeightY, p.position.z);
        tmpQuat.setFromAxisAngle(tmpUp, -p.normalAngleRad);
        tmpScale.set(r * 0.85, r * 1.45, r * 0.85);
        crystalsMesh.setMatrixAt(i, tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));
      }
      prevPrismN = prismN;
      flushInstances(pedestalsMesh, prismN, prismDirty);
      flushInstances(crystalsMesh, prismN, prismDirty);

      const count = Math.min(state.beams.length, maxLaserBeams);
      activeBeamCount = count;
      let dirty = count !== prevBeamN;
      for (let i = 0; i < count; i++) {
        const s = state.beams[i];
        if (!s) continue;
        if (!setRow(prevBeam, i * 5, i >= prevBeamN, s.start.x, s.start.z, s.end.x, s.end.z, s.beamRadius))
          continue;
        dirty = true;
        tmpStart.set(s.start.x, beamHeightY, s.start.z);
        tmpEnd.set(s.end.x, beamHeightY, s.end.z);
        tmpMid.addVectors(tmpStart, tmpEnd).multiplyScalar(0.5);
        tmpDir.subVectors(tmpEnd, tmpStart);
        const len = Math.max(0.001, tmpDir.length());
        tmpQuat.setFromUnitVectors(tmpUp, tmpDir.divideScalar(len));
        const vr = Math.max(0.06, s.beamRadius * 0.35);
        tmpScale.set(vr, len, vr);
        laserBeamMesh.setMatrixAt(i, tmpMatrix.compose(tmpMid, tmpQuat, tmpScale));
      }
      prevBeamN = count;
      flushInstances(laserBeamMesh, count, dirty);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      activeBeamCount = 0;
      prevBeamN = prevEmN = prevPrismN = prevMonoN = -1;
      for (const p of dynamicPools) {
        p.count = 0;
        p.visible = false;
      }
      group.removeFromParent();
      bag.dispose();
      bloomFloraMesh = bloomArchMesh = null;
    },
  };
}
