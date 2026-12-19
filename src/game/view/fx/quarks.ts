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

export interface QuarksFx {
  burst(x: number, y: number, z: number, colorHex: number, count?: number): void;
  update(dt: number): void;
  dispose(): void;
}

export function createQuarksFx(scene: THREE.Scene): QuarksFx {
  const batchRenderer = new BatchedParticleRenderer();
  batchRenderer.name = 'quarks-particles';
  scene.add(batchRenderer as unknown as THREE.Object3D);

  const active: { sys: ParticleSystem; ttl: number }[] = [];
  const matCache = new Map<number, THREE.MeshBasicNodeMaterial>();

  function getBurstMaterial(colorHex: number): THREE.MeshBasicNodeMaterial {
    let mat = matCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicNodeMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      matCache.set(colorHex, mat);
    }
    return mat;
  }

  function burst(x: number, y: number, z: number, colorHex: number, count = 18): void {
    markUsed('three.quarks');
    if (active.length >= 16) return;
    const c = new THREE.Color(colorHex);
    const mat = getBurstMaterial(colorHex);
    const sys = new ParticleSystem({
      duration: 0.45,
      looping: false,
      startLife: new IntervalValue(0.18, 0.42),
      startSpeed: new IntervalValue(2.2, 6.8),
      startSize: new IntervalValue(0.06, 0.16),
      startColor: new ColorRange(new QVector4(c.r, c.g, c.b, 1), new QVector4(1, 1, 1, 0.9)),
      worldSpace: true,
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [
        { time: 0, count: new ConstantValue(count), cycle: 1, interval: 0.01, probability: 1 },
      ],
      shape: new PointEmitter(),
      material: mat as unknown as THREE.Material,
      renderMode: RenderMode.BillBoard,
      behaviors: [new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.65, 0.25, 0), 0]]))],
    });
    sys.emitter.position.set(x, y, z);
    batchRenderer.addSystem(sys);
    scene.add(sys.emitter as unknown as THREE.Object3D);
    active.push({ sys, ttl: 0.55 });
  }

  return {
    burst,
    update(dt) {
      const safeDt = Math.min(dt, 0.05);
      batchRenderer.update(safeDt);
      for (let i = active.length - 1; i >= 0; i--) {
        const entry = active[i];
        if (!entry) continue;
        entry.ttl -= safeDt;
        if (entry.ttl <= 0) {
          batchRenderer.deleteSystem(entry.sys);
          entry.sys.emitter.removeFromParent();
          entry.sys.dispose();
          active.splice(i, 1);
        }
      }
    },
    dispose() {
      for (const entry of active) {
        batchRenderer.deleteSystem(entry.sys);
        entry.sys.emitter.removeFromParent();
        entry.sys.dispose();
      }
      active.length = 0;
      for (const mat of matCache.values()) mat.dispose();
      matCache.clear();
      batchRenderer.removeFromParent();
      batchRenderer.dispose();
    },
  };
}
