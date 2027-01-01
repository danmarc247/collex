import {
  abs,
  clamp,
  color,
  dot,
  float,
  instancedBufferAttribute,
  max,
  mix,
  normalView,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import {
  type BloomGalleryLayout,
  type LaserPrismSystemState,
  MIRROR_FLOOR_PHYSICS,
  POLARIZED_PRISM_FLOOR_MATERIAL,
  type TriptychMonolithZoneState,
} from '../../../sim/systems';

const MAX_OPTIC_EMISSIVE = 2.8;
export const DEFAULT_MAX_LASER_BEAMS = 48;
export const DEFAULT_MAX_PRISMS = 16;
export const DEFAULT_MAX_EMITTERS = 12;
export const DEFAULT_BEAM_HEIGHT_Y = 1.15;

export const tmpStart = new THREE.Vector3();
export const tmpEnd = new THREE.Vector3();
export const tmpMid = new THREE.Vector3();
export const tmpDir = new THREE.Vector3();
export const tmpPos = new THREE.Vector3();
export const tmpUp = new THREE.Vector3(0, 1, 0);
export const tmpQuat = new THREE.Quaternion();
export const tmpScale = new THREE.Vector3();
export const tmpMatrix = new THREE.Matrix4();
export const oneScale = new THREE.Vector3(1, 1, 1);

export function makeGroup(name: string, visible = false): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.visible = visible;
  return g;
}

export function flushInstances(mesh: THREE.InstancedMesh, count: number, dirty: boolean): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (!dirty || count <= 0) return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = true;
}

export function setRow(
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

export interface GalleryOpticViewOptions {
  readonly floorWidth?: number;
  readonly floorDepth?: number;
  readonly maxLaserBeams?: number;
  readonly maxPrisms?: number;
  readonly maxEmitters?: number;
  readonly beamHeightY?: number;
  readonly gatePosition?: readonly [number, number];
  readonly bloomLayout?: BloomGalleryLayout;
  /** The Zone whose gate posts or pedestals are read; without it they stay away. */
  readonly devices?: 'triptych_monolith' | 'polarized_prism';
}

export interface GalleryOpticView {
  /** The gate posts or pedestals are read. */
  readonly ready: Promise<void>;
  readonly group: THREE.Group;
  readonly triptychGroup: THREE.Group;
  readonly prismGroup: THREE.Group;
  readonly bloomGroup: THREE.Group;
  readonly mirrorFloorMesh: THREE.Mesh;
  readonly mirrorFloorMaterial: THREE.MeshStandardNodeMaterial;
  readonly crystalMaterial: THREE.MeshStandardNodeMaterial;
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

export function createMonolithCoreMaterial(
  uTime: THREE.UniformNode<'float', number>,
  alignedAttr: THREE.InstancedBufferAttribute,
  pulseAttr: THREE.InstancedBufferAttribute,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.2, metalness: 0.35 });
  mat.name = 'triptych_monolith_core_mat';
  const alignedNode = instancedBufferAttribute<'float'>(alignedAttr, 'float');
  const pulseNode = instancedBufferAttribute<'float'>(pulseAttr, 'float');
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

export function createLaserBeamMaterial(
  uTime: THREE.UniformNode<'float', number>,
): THREE.MeshBasicNodeMaterial {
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
