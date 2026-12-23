/**
 * WebGPU Batched Particle FX Module (`three.quarks/webgpu`).
 *
 * Uses `three.quarks@0.18.0`'s native WebGPU `BatchedParticleRenderer` for crisp,
 * palette-graded combat impact bursts, crit sparks, and portal energy flares in a single
 * batched GPU draw call.
 */
import * as THREE from 'three/webgpu';
import {
  BatchedParticleRenderer,
  Bezier,
  ColorRange,
  ConstantValue,
  IntervalValue,
  ParticleSystem,
  PiecewiseBezier,
  PointEmitter,
  Vector4 as QVector4,
  RenderMode,
  SizeOverLife,
} from 'three.quarks/webgpu';
import { markUsed } from '../../../engine/libraryRegistry';

export const MAX_QUARKS_POOL = 16;

const BURST_DURATION = 0.45;
const BURST_TTL = 0.55;
const DEFAULT_BURST_COUNT = 18;

export interface QuarksFx {
  burst(x: number, y: number, z: number, colorHex: number, count?: number): void;
  update(dt: number): void;
  dispose(): void;
}

interface PooledBurst {
  sys: ParticleSystem;
  colorRange: ColorRange;
  burstCount: ConstantValue;
  ttl: number;
  active: boolean;
  seq: number;
}

/** The burst of a hit: small and cyan, larger and red for a critical one. */
export function hitBurst(
  particles: Pick<QuarksFx, 'burst'> | null,
  at: { x: number; z: number; crit: boolean },
): void {
  particles?.burst(at.x, 1.0, at.z, at.crit ? 0xff2442 : 0x18e0d0, at.crit ? 22 : 10);
}

export function createQuarksFx(parent: THREE.Object3D): QuarksFx {
  // Quarks unregisters emitters whose root is not a Scene on the first update.
  // The actor effects group is still detached while its constructor runs.
  const scene = parent instanceof THREE.Scene ? parent : new THREE.Scene();
  const batchRenderer = new BatchedParticleRenderer();
  batchRenderer.name = 'quarks-particles';
  scene.add(batchRenderer as unknown as THREE.Object3D);

  const sharedMaterial = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const scratchColor = new THREE.Color();

  const pool: PooledBurst[] = [];
  for (let i = 0; i < MAX_QUARKS_POOL; i++) {
    const colorRange = new ColorRange(new QVector4(1, 1, 1, 1), new QVector4(1, 1, 1, 0.9));
    const burstCount = new ConstantValue(DEFAULT_BURST_COUNT);
    const sys = new ParticleSystem({
      duration: BURST_DURATION,
      looping: false,
      startLife: new IntervalValue(0.18, 0.42),
      startSpeed: new IntervalValue(2.2, 6.8),
      startSize: new IntervalValue(0.06, 0.16),
      startColor: colorRange,
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: burstCount, cycle: 1, interval: 0.01, probability: 1 }],
      shape: new PointEmitter(),
      material: sharedMaterial as unknown as THREE.Material,
      renderMode: RenderMode.BillBoard,
      behaviors: [new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.65, 0.25, 0), 0]]))],
    });
    sys.emitter.visible = false;
    batchRenderer.addSystem(sys);
    scene.add(sys.emitter as unknown as THREE.Object3D);
    pool.push({ sys, colorRange, burstCount, ttl: 0, active: false, seq: 0 });
  }
  // Prime each system's one-time render registration during startup so hot bursts never call updateSystem/addSystem.
  batchRenderer.update(0);
  for (const slot of pool) slot.sys.stop();
  if (scene !== parent) parent.add(...scene.children);

  let activeCount = 0;
  let seqCounter = 0;
  let disposed = false;

  function acquireSlot(): PooledBurst {
    let oldest = pool[0] as PooledBurst;
    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i];
      if (!slot) continue;
      if (!slot.active) return slot;
      if (slot.ttl < oldest.ttl || (slot.ttl === oldest.ttl && slot.seq < oldest.seq)) {
        oldest = slot;
      }
    }
    return oldest;
  }

  function burst(x: number, y: number, z: number, colorHex: number, count = DEFAULT_BURST_COUNT): void {
    markUsed('three.quarks');
    if (disposed || pool.length === 0) return;

    const slot = acquireSlot();
    scratchColor.setHex(colorHex);
    slot.colorRange.a.set(scratchColor.r, scratchColor.g, scratchColor.b, 1);
    slot.burstCount.value = count;

    slot.sys.emitter.position.set(x, y, z);
    slot.sys.emitter.updateMatrixWorld(true);
    slot.sys.emitter.visible = true;
    slot.sys.restart();

    slot.ttl = BURST_TTL;
    if (!slot.active) activeCount++;
    slot.active = true;
    slot.seq = ++seqCounter;
  }

  return {
    burst,
    update(dt) {
      if (disposed || activeCount === 0) return;
      const safeDt = Math.min(dt, 0.05);
      for (let i = 0; i < pool.length; i++) {
        const slot = pool[i];
        if (!slot?.active) continue;
        slot.ttl -= safeDt;
        if (slot.ttl <= 0) {
          slot.sys.stop();
          slot.sys.emitter.visible = false;
          slot.active = false;
          activeCount--;
          slot.ttl = 0;
        }
      }
      // Collect once after the final stop so no stale instances remain while idle.
      batchRenderer.update(safeDt);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (let i = 0; i < pool.length; i++) {
        const slot = pool[i];
        if (!slot) continue;
        batchRenderer.deleteSystem(slot.sys);
        slot.sys.emitter.removeFromParent();
        slot.sys.dispose();
      }
      pool.length = 0;
      sharedMaterial.dispose();
      batchRenderer.removeFromParent();
      batchRenderer.dispose();
    },
  };
}
