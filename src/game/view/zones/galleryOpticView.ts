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

interface MonolithPillarRig {
  readonly id: (typeof TRIPTYCH_MONOLITH_IDS)[number];
  readonly root: THREE.Group;
  readonly coreMesh: THREE.Mesh;
  readonly uAligned: THREE.UniformNode<'float', number>;
  readonly uPulse: THREE.UniformNode<'float', number>;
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

  // Subtle TSL specular grid & Fresnel sheen (WebGPU + WebGL 2 parity)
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
  const cyanCol = color(options.rimCyanHex ?? 0x05d9e8);
  const magentaCol = color(options.rimMagentaHex ?? 0xff2a6d);
  const spectralRim = mix(cyanCol, magentaCol, dispersionPhase);

  const finalCol = mix(baseCol, spectralRim, fresnel.mul(0.75).add(0.12));
  const emissiveRaw = spectralRim.mul(fresnel.mul(1.25).add(0.2));

  mat.colorNode = vec4(finalCol, float(0.86));
  mat.emissiveNode = emissiveRaw.min(vec3(MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE, MAX_OPTIC_EMISSIVE));

  return mat;
}

function createMonolithCoreMaterial(
  uTime: THREE.UniformNode<'float', number>,
  uAligned: THREE.UniformNode<'float', number>,
  uPulse: THREE.UniformNode<'float', number>,
  name: string,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.2,
    metalness: 0.35,
  });
  mat.name = name;

  const wave = sin(uv().y.mul(12.0).sub(uTime.mul(4.0)))
    .mul(0.2)
    .add(0.8);
  const idleCol = color(0x3a255e);
  const alignedCol = color(0xffc857);
  const activeCol = mix(idleCol, alignedCol, clamp(uAligned, 0, 1));

  mat.colorNode = vec4(activeCol, float(1));
  mat.emissiveNode = activeCol
    .mul(wave)
    .mul(clamp(uPulse, 0.2, 1.5))
    .mul(float(0.35).add(clamp(uAligned, 0, 1).mul(1.15)))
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

  const uvCoord = uv();
  const scan = sin(uvCoord.y.mul(28.0).add(uTime.mul(6.0)))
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
  const beamCol = mix(color(0xff2a6d), color(0x05d9e8), float(0.28)).mul(shimmer);
  mat.colorNode = vec4(beamCol, float(0.92));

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

  const makeGroup = (name: string, visible = false) => {
    const g = new THREE.Group();
    g.name = name;
    g.visible = visible;
    return g;
  };
  const group = makeGroup('gallery_optic_view', true);
  const triptychGroup = makeGroup('triptych_monolith_group');
  const prismGroup = makeGroup('polarized_prism_group');
  const bloomGroup = makeGroup('bloom_gallery_group');
  group.add(triptychGroup, prismGroup, bloomGroup);

  const uTime = uniform(0);
  const bag = createDisposalBag();
  bag.instancesUnder(group);

  // 1. POLARIZED PRISM — Mirror Floor, Crystal Prisms, Emitters & Laser Beams
  const mirrorFloorGeo = bag.geometry(new THREE.PlaneGeometry(floorWidth, floorDepth));
  mirrorFloorGeo.rotateX(-Math.PI / 2);
  const mirrorFloorMaterial = bag.material(createMirrorFloorMaterial());
  const mirrorFloorMesh = new THREE.Mesh(mirrorFloorGeo, mirrorFloorMaterial);
  mirrorFloorMesh.name = 'polarized_prism_mirror_floor';
  mirrorFloorMesh.position.set(floorWidth * 0.5, 0, floorDepth * 0.5);
  mirrorFloorMesh.receiveShadow = true;
  prismGroup.add(mirrorFloorMesh);

  const crystalMaterial = bag.material(createCrystalRefractionMaterial(uTime));
  const crystalGeo = bag.geometry(new THREE.OctahedronGeometry(1.0, 0));
  const prismPedestalGeo = bag.geometry(new THREE.CylinderGeometry(0.62, 0.78, 0.45, 6));
  const prismPedestalMat = bag.material(
    new THREE.MeshStandardNodeMaterial({ color: 0x181a2c, roughness: 0.35, metalness: 0.78 }),
  );
  prismPedestalMat.name = 'polarized_prism_pedestal_mat';

  const prismSlots: THREE.Group[] = [];
  const prismCrystals: THREE.Mesh[] = [];
  for (let i = 0; i < maxPrisms; i++) {
    const slot = makeGroup(`polarized_prism_slot_${i}`);
    const pedestal = new THREE.Mesh(prismPedestalGeo, prismPedestalMat);
    pedestal.position.y = 0.225;
    const crystal = new THREE.Mesh(crystalGeo, crystalMaterial);
    crystal.position.y = beamHeightY;
    crystal.scale.set(0.75, 1.35, 0.75);
    slot.add(pedestal, crystal);
    prismGroup.add(slot);
    prismSlots.push(slot);
    prismCrystals.push(crystal);
  }

  const emitterGeo = bag.geometry(new THREE.CylinderGeometry(0.32, 0.42, 1.35, 8));
  const emitterMat = bag.material(
    new THREE.MeshStandardNodeMaterial({ color: 0x222036, roughness: 0.32, metalness: 0.85 }),
  );
  emitterMat.name = 'polarized_prism_emitter_mat';

  const emitterSlots: THREE.Mesh[] = [];
  for (let i = 0; i < maxEmitters; i++) {
    const mesh = new THREE.Mesh(emitterGeo, emitterMat);
    mesh.name = `polarized_prism_emitter_${i}`;
    mesh.visible = false;
    prismGroup.add(mesh);
    emitterSlots.push(mesh);
  }

  // Unit cylinder along +Y (length 1, radius 1) oriented per laser segment via InstancedMesh
  const beamGeo = bag.geometry(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true));
  const beamMat = bag.material(createLaserBeamMaterial(uTime));
  const laserBeamMesh = bag.instanced(new THREE.InstancedMesh(beamGeo, beamMat, maxLaserBeams));
  laserBeamMesh.name = 'polarized_prism_laser_beams';
  laserBeamMesh.count = 0;
  laserBeamMesh.visible = false;
  laserBeamMesh.frustumCulled = false;
  laserBeamMesh.renderOrder = 4;
  prismGroup.add(laserBeamMesh);

  // 2. TRIPTYCH MONOLITH — 3 Alignment Pillars & Synchronized Light-Wall Gate
  const monolithBodyGeo = bag.geometry(new THREE.BoxGeometry(1.3, 4.6, 0.85));
  const monolithCoreGeo = bag.geometry(new THREE.BoxGeometry(0.32, 3.8, 0.92));
  const monolithStoneMat = bag.material(
    new THREE.MeshStandardNodeMaterial({
      color: 0x1a1628,
      roughness: 0.52,
      metalness: 0.45,
    }),
  );
  monolithStoneMat.name = 'triptych_monolith_stone_mat';

  const monolithRigs: MonolithPillarRig[] = [];
  for (const id of TRIPTYCH_MONOLITH_IDS) {
    const root = new THREE.Group();
    root.name = `triptych_monolith_${id}`;

    const uAligned = uniform(0);
    const uPulse = uniform(0.25);
    const coreMat = bag.material(
      createMonolithCoreMaterial(uTime, uAligned, uPulse, `triptych_monolith_core_${id}`),
    );

    const body = new THREE.Mesh(monolithBodyGeo, monolithStoneMat);
    body.position.y = 2.3;

    const coreMesh = new THREE.Mesh(monolithCoreGeo, coreMat);
    coreMesh.position.y = 2.35;

    root.add(body, coreMesh);
    triptychGroup.add(root);

    monolithRigs.push({
      id,
      root,
      coreMesh,
      uAligned,
      uPulse,
    });
  }

  // Synchronized Light-Wall Gate
  const gatePylonGeo = bag.geometry(new THREE.BoxGeometry(0.7, 4.2, 0.7));
  const gateBarrierGeo = bag.geometry(new THREE.PlaneGeometry(7.2, 3.8));
  const uGateOpenProgress = uniform(0);
  const gateBarrierMat = bag.material(createLightWallBarrierMaterial(uTime, uGateOpenProgress));

  const gateRoot = new THREE.Group();
  gateRoot.name = 'triptych_light_wall_gate_root';
  gateRoot.position.set(gatePos[0], 0, gatePos[1]);

  const gateLeftPylon = new THREE.Mesh(gatePylonGeo, monolithStoneMat);
  gateLeftPylon.position.set(-3.95, 2.1, 0);
  const gateRightPylon = new THREE.Mesh(gatePylonGeo, monolithStoneMat);
  gateRightPylon.position.set(3.95, 2.1, 0);

  const lightWallGateMesh = new THREE.Mesh(gateBarrierGeo, gateBarrierMat);
  lightWallGateMesh.name = 'triptych_light_wall_barrier';
  lightWallGateMesh.position.set(0, 1.95, 0);
  lightWallGateMesh.renderOrder = 3;

  gateRoot.add(gateLeftPylon, gateRightPylon, lightWallGateMesh);
  triptychGroup.add(gateRoot);

  // =========================================================================
  // 3. BLOOM GALLERY (optional flora & canopy arch meshes)
  // =========================================================================
  const floraStemGeo = bag.geometry(new THREE.ConeGeometry(0.55, 1.0, 7));
  const archSpanGeo = bag.geometry(new THREE.TorusGeometry(0.5, 0.08, 8, 20, Math.PI));
  let bloomBuiltSeed: number | null = null;
  const bloomFloraMeshes: THREE.Mesh[] = [];

  const buildBloomMeshes = (layout: BloomGalleryLayout): void => {
    if (bloomBuiltSeed === layout.seed) return;
    bloomBuiltSeed = layout.seed;
    bloomGroup.clear();
    bloomFloraMeshes.length = 0;

    for (const node of layout.floraNodes) {
      const mesh = new THREE.Mesh(floraStemGeo, crystalMaterial);
      mesh.name = `bloom_flora_${node.id}`;
      mesh.position.set(node.x, node.height * 0.5, node.z);
      mesh.scale.set(node.radius, node.height, node.radius);
      bloomGroup.add(mesh);
      bloomFloraMeshes.push(mesh);
    }

    for (const arch of layout.canopyArches) {
      const mesh = new THREE.Mesh(archSpanGeo, crystalMaterial);
      mesh.name = `bloom_arch_${arch.id}`;
      mesh.position.set(arch.x, 0, arch.z);
      mesh.scale.set(arch.spanWidth, arch.archHeight, 1.0);
      mesh.rotation.y = arch.rotationRad;
      bloomGroup.add(mesh);
    }
  };

  if (options.bloomLayout) {
    buildBloomMeshes(options.bloomLayout);
  }

  // Scratch math objects for zero per-frame allocations
  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpMatrix = new THREE.Matrix4();

  const prevBeamData = new Float64Array(maxLaserBeams * 5);
  let prevBeamCount = -1;
  let activeBeamCount = 0;
  let disposed = false;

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
    getActiveBeamCount(): number {
      return activeBeamCount;
    },
    updateBloom(layout: BloomGalleryLayout, timeSec: number): void {
      if (disposed) return;
      const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
      uTime.value = safeTime;
      bloomGroup.visible = true;
      buildBloomMeshes(layout);
      for (let i = 0; i < bloomFloraMeshes.length; i++) {
        const mesh = bloomFloraMeshes[i];
        const node = layout.floraNodes[i];
        if (!mesh || !node) continue;
        mesh.rotation.y = safeTime * 0.35 + node.phaseOffsetRad;
      }
    },
    updateTriptych(state: TriptychMonolithZoneState, timeSec: number): void {
      if (disposed) return;
      const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
      uTime.value = safeTime;
      triptychGroup.visible = true;

      for (const rig of monolithRigs) {
        const m = state.monoliths.find((item) => item.id === rig.id);
        if (!m) continue;
        rig.root.position.set(m.x, 0, m.z);
        rig.uAligned.value = m.aligned ? 1.0 : 0.0;
        rig.uPulse.value = m.pulseIntensity;
      }

      const openProgress = Math.max(0, Math.min(1, state.gate.openProgress));
      uGateOpenProgress.value = openProgress;
      const isOpen = state.gate.status === 'open' && !state.gate.blocksPath;
      lightWallGateMesh.visible = !isOpen;
      lightWallGateMesh.scale.set(1, Math.max(0.05, 1 - openProgress), 1);
    },
    updatePrism(state: LaserPrismSystemState, timeSec: number): void {
      if (disposed) return;
      uTime.value = Number.isFinite(timeSec) ? timeSec : 0;
      prismGroup.visible = true;

      // 1. Sync emitters
      const emitterCount = Math.min(state.emitters.length, emitterSlots.length);
      for (let i = 0; i < emitterSlots.length; i++) {
        const slot = emitterSlots[i];
        const emitter = i < emitterCount ? state.emitters[i] : undefined;
        if (!slot) continue;
        if (!emitter) {
          slot.visible = false;
          continue;
        }
        slot.visible = emitter.active;
        slot.position.set(emitter.origin.x, 0.675, emitter.origin.z);
        slot.rotation.y = -emitter.directionRad;
      }

      // 2. Sync rotating crystal prisms
      const prismCount = Math.min(state.prisms.length, prismSlots.length);
      for (let i = 0; i < prismSlots.length; i++) {
        const slot = prismSlots[i];
        const crystal = prismCrystals[i];
        const prism = i < prismCount ? state.prisms[i] : undefined;
        if (!slot || !crystal) continue;
        if (!prism) {
          slot.visible = false;
          continue;
        }
        slot.visible = true;
        slot.position.set(prism.position.x, 0, prism.position.z);
        crystal.rotation.y = -prism.normalAngleRad;
        const r = Math.max(0.3, prism.radius);
        crystal.scale.set(r * 0.85, r * 1.45, r * 0.85);
      }

      // 3. Sync instanced laser beam segments with dirty check & tight upload range
      const count = Math.min(state.beams.length, maxLaserBeams);
      activeBeamCount = count;
      laserBeamMesh.count = count;
      laserBeamMesh.visible = count > 0;

      let dirty = count !== prevBeamCount;
      for (let i = 0; i < count; i++) {
        const seg = state.beams[i];
        if (!seg) continue;
        const o = i * 5;
        if (
          !dirty &&
          prevBeamData[o] === seg.start.x &&
          prevBeamData[o + 1] === seg.start.z &&
          prevBeamData[o + 2] === seg.end.x &&
          prevBeamData[o + 3] === seg.end.z &&
          prevBeamData[o + 4] === seg.beamRadius
        ) {
          continue;
        }
        dirty = true;
        prevBeamData[o] = seg.start.x;
        prevBeamData[o + 1] = seg.start.z;
        prevBeamData[o + 2] = seg.end.x;
        prevBeamData[o + 3] = seg.end.z;
        prevBeamData[o + 4] = seg.beamRadius;
        tmpStart.set(seg.start.x, beamHeightY, seg.start.z);
        tmpEnd.set(seg.end.x, beamHeightY, seg.end.z);
        tmpMid.addVectors(tmpStart, tmpEnd).multiplyScalar(0.5);
        tmpDir.subVectors(tmpEnd, tmpStart);
        const len = Math.max(0.001, tmpDir.length());
        tmpDir.divideScalar(len);
        tmpQuat.setFromUnitVectors(tmpUp, tmpDir);
        const visualRadius = Math.max(0.06, seg.beamRadius * 0.35);
        tmpScale.set(visualRadius, len, visualRadius);
        tmpMatrix.compose(tmpMid, tmpQuat, tmpScale);
        laserBeamMesh.setMatrixAt(i, tmpMatrix);
      }
      prevBeamCount = count;
      if (dirty && count > 0) {
        laserBeamMesh.instanceMatrix.clearUpdateRanges();
        laserBeamMesh.instanceMatrix.addUpdateRange(0, count * 16);
        laserBeamMesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      activeBeamCount = 0;
      prevBeamCount = -1;
      laserBeamMesh.count = 0;
      laserBeamMesh.visible = false;
      group.removeFromParent();
      bag.dispose();
    },
  };
}
