/**
 * WebGPU compute-shader spark particle layer with clean WebGL 2 fallback.
 *
 * When running on a WebGPU backend, particle state (position+age and velocity+life) lives in
 * StorageInstancedBufferAttributes updated entirely on the GPU via a TSL ComputeNode and rendered
 * directly by an instanced SpriteNodeMaterial with zero per-frame CPU-to-GPU buffer uploads.
 * On WebGL 2 (`?forceWebGL=1`) or headless environments without `renderer.compute`, creation
 * returns `null` with zero GPU allocations.
 */
import {
  clamp,
  cos,
  Fn,
  float,
  fract,
  If,
  instanceIndex,
  length,
  mix,
  mod,
  pow,
  sin,
  smoothstep,
  storage,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import type { ComputeNode } from 'three/webgpu';
import * as THREE from 'three/webgpu';

const MAX_PARTICLE_LIFE = 0.9;
const DEFAULT_BURST_COUNT = 24;

export interface WebGpuComputeParticles {
  readonly mesh: THREE.InstancedMesh;
  readonly computeNode: ComputeNode;
  readonly capacity: number;
  readonly active: boolean;
  burst(x: number, y: number, z: number, count?: number): void;
  update(dt: number, reducedMotion?: boolean): void;
  dispose(): void;
}

/**
 * Returns true only when the renderer uses a non-WebGL (WebGPU) backend and exposes `compute()`.
 */
export function isWebGpuComputeSupported(
  renderer: THREE.WebGPURenderer | null | undefined,
): renderer is THREE.WebGPURenderer {
  if (!renderer) return false;
  const backend = (renderer as { backend?: { isWebGLBackend?: boolean } }).backend;
  if (backend?.isWebGLBackend) return false;
  return typeof (renderer as { compute?: unknown }).compute === 'function';
}

/**
 * Creates a GPU-driven spark particle layer on WebGPU, or returns `null` on WebGL 2 / Node.
 */
export function createWebGpuComputeParticles(
  renderer: THREE.WebGPURenderer | null | undefined,
  capacity = 256,
): WebGpuComputeParticles | null {
  if (!isWebGpuComputeSupported(renderer)) return null;

  const safeCapacity = Math.max(1, Math.floor(capacity));
  const posAgeData = new Float32Array(safeCapacity * 4);
  const velLifeData = new Float32Array(safeCapacity * 4);
  const posAgeAttr = new THREE.StorageInstancedBufferAttribute(posAgeData, 4);
  const velLifeAttr = new THREE.StorageInstancedBufferAttribute(velLifeData, 4);

  // Separate storage nodes: compute shader writes read/write, render material reads readOnly.
  const posAgeCompute = storage(posAgeAttr, 'vec4');
  const velLifeCompute = storage(velLifeAttr, 'vec4');
  const posAgeRead = storage(posAgeAttr, 'vec4').toReadOnly();
  const velLifeRead = storage(velLifeAttr, 'vec4').toReadOnly();

  const uDt = uniform(0);
  const uBurstOrigin = uniform(new THREE.Vector3());
  const uBurstStart = uniform(0);
  const uBurstCount = uniform(0);
  const uBurstSeed = uniform(0);

  const capF = float(safeCapacity);
  const computeNode = Fn(() => {
    const idxF = float(instanceIndex);
    const posAge = posAgeCompute.element(instanceIndex);
    const velLife = velLifeCompute.element(instanceIndex);

    const rel = mod(idxF.sub(uBurstStart).add(capF), capF);
    const shouldSpawn = uBurstCount.greaterThan(0.5).and(rel.lessThan(uBurstCount));
    If(shouldSpawn, () => {
      const seedA = idxF.mul(12.9898).add(uBurstSeed.mul(78.233));
      const h1 = fract(sin(seedA).mul(43758.5453));
      const h2 = fract(sin(seedA.add(19.19)).mul(24634.6345));
      const h3 = fract(sin(seedA.add(47.37)).mul(19341.2173));
      const angle = h1.mul(Math.PI * 2);
      const speed = mix(2.2, 6.8, h2);
      const vy = mix(2.5, 6.2, h3);
      const life = mix(0.35, 0.85, h1);
      posAge.assign(vec4(uBurstOrigin.x, uBurstOrigin.y, uBurstOrigin.z, 0.0));
      velLife.assign(vec4(cos(angle).mul(speed), vy, sin(angle).mul(speed), life));
    }).Else(() => {
      const life = velLife.w;
      If(life.greaterThan(0.001), () => {
        const nextAge = posAge.w.add(uDt);
        If(nextAge.greaterThanEqual(life), () => {
          velLife.w.assign(0.0);
          posAge.w.assign(0.0);
        }).Else(() => {
          const drag = float(1.0).sub(uDt.mul(2.4)).max(0.1);
          velLife.xyz.mulAssign(drag);
          velLife.y.subAssign(float(14.0).mul(uDt));
          posAge.xyz.addAssign(velLife.xyz.mul(uDt));
          If(posAge.y.lessThan(0.05), () => {
            posAge.y.assign(0.05);
            velLife.y.assign(velLife.y.abs().mul(0.42));
            velLife.x.mulAssign(0.75);
            velLife.z.mulAssign(0.75);
          });
          posAge.w.assign(nextAge);
        });
      });
    });
  })().compute(safeCapacity);

  const mat = new THREE.SpriteNodeMaterial();
  mat.name = 'fx_compute_particles';
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.AdditiveBlending;

  const pRead = posAgeRead.element(instanceIndex);
  const vRead = velLifeRead.element(instanceIndex);
  const alive = vRead.w.greaterThan(0.001);
  const t = clamp(pRead.w.div(vRead.w.max(0.001)), 0.0, 1.0);
  const d = length(uv().sub(0.5));
  const mask = pow(float(1.0).sub(smoothstep(0.0, 0.5, d)), 2.2);

  mat.positionNode = pRead.xyz;
  mat.scaleNode = alive.select(float(0.18).mul(float(1.0).sub(t.mul(0.65))), float(0.0));
  mat.colorNode = mix(vec3(1.0, 0.88, 0.45), vec3(1.0, 0.42, 0.12), t).mul(float(1.8));
  mat.opacityNode = alive.select(mask.mul(float(1.0).sub(t)), float(0.0));

  const geo = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.InstancedMesh(geo, mat, safeCapacity);
  mesh.name = 'fx_compute_particles';
  mesh.frustumCulled = false;
  mesh.renderOrder = 21;
  mesh.visible = false;

  let cursor = 0;
  let activeTimer = 0;
  let pendingBurstCount = 0;
  let burstSeed = 0;
  let disposed = false;

  return {
    mesh,
    computeNode,
    capacity: safeCapacity,
    get active(): boolean {
      return !disposed && (activeTimer > 0 || pendingBurstCount > 0);
    },
    burst(x: number, y: number, z: number, count = DEFAULT_BURST_COUNT): void {
      if (disposed || count <= 0) return;
      const n = Math.min(safeCapacity, Math.max(1, Math.floor(count)));
      uBurstOrigin.value.set(x, y, z);
      uBurstStart.value = cursor;
      uBurstCount.value = n;
      pendingBurstCount = n;
      burstSeed = (burstSeed + 1) % 65536;
      uBurstSeed.value = burstSeed;
      cursor = (cursor + n) % safeCapacity;
      activeTimer = MAX_PARTICLE_LIFE;
      mesh.visible = true;
    },
    update(dt: number, reducedMotion = false): void {
      if (disposed) return;
      if (reducedMotion) {
        pendingBurstCount = 0;
        uBurstCount.value = 0;
        mesh.visible = false;
        return;
      }
      if (activeTimer <= 0 && pendingBurstCount === 0) {
        mesh.visible = false;
        return;
      }
      const clampedDt = Math.max(0, Math.min(dt, 0.1));
      uDt.value = clampedDt;
      mesh.visible = true;
      renderer.compute(computeNode);
      pendingBurstCount = 0;
      uBurstCount.value = 0;
      activeTimer = Math.max(0, activeTimer - clampedDt);
      if (activeTimer <= 0) mesh.visible = false;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      activeTimer = 0;
      pendingBurstCount = 0;
      uBurstCount.value = 0;
      mesh.visible = false;
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
      mesh.dispose();
      posAgeData.fill(0);
      velLifeData.fill(0);
    },
  };
}

/**
 * Replaces any attached compute particle layer on `group` using `renderer`.
 */
export function attachComputeParticles(
  group: THREE.Group,
  current: WebGpuComputeParticles | null,
  renderer: THREE.WebGPURenderer | null | undefined,
  capacity = 256,
): WebGpuComputeParticles | null {
  current?.dispose();
  const next = createWebGpuComputeParticles(renderer, capacity);
  if (next) group.add(next.mesh);
  return next;
}
