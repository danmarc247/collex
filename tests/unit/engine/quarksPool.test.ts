import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three/webgpu';
import { BatchedParticleRenderer, type ColorRange, ParticleSystem } from 'three.quarks/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { createQuarksFx, MAX_QUARKS_POOL } from '../../../src/game/view/fx/quarks';

function findBatchRenderer(scene: THREE.Object3D): BatchedParticleRenderer {
  const found = scene.children.find((child) => child.name === 'quarks-particles') as
    | BatchedParticleRenderer
    | undefined;
  if (!found) {
    throw new Error('Expected BatchedParticleRenderer child "quarks-particles" on scene');
  }
  return found;
}

describe('quarksFx pooled ParticleSystem bursts', () => {
  test('imports only from three/webgpu and three.quarks/webgpu and avoids per-hit allocations', () => {
    const srcPath = join(import.meta.dirname, '../../../src/game/view/fx/quarks.ts');
    const source = readFileSync(srcPath, 'utf8');

    expect(source).toMatch(/from\s+['"]three\/webgpu['"]/);
    expect(source).toMatch(/from\s+['"]three\.quarks\/webgpu['"]/);
    expect(source).not.toMatch(/from\s+['"]three['"]/);
    expect(source).not.toMatch(/\bWebGLRenderer\b/);
    expect(source).not.toMatch(/\bShaderMaterial\b/);
    expect(source).not.toMatch(/\bRawShaderMaterial\b/);

    // Verify burst() and update() do not allocate ParticleSystem or THREE.Color.
    const burstFnStart = source.indexOf('function burst(');
    const returnStart = source.indexOf('return {', burstFnStart);
    const hotPath = source.slice(burstFnStart, source.indexOf('dispose()', returnStart));
    expect(hotPath).not.toMatch(/\bnew\s+ParticleSystem\b/);
    expect(hotPath).not.toMatch(/\bnew\s+THREE\.Color\b/);
    expect(hotPath).not.toMatch(/\.dispose\(/);
  });

  test('reuses a bounded pool across 50 consecutive hit bursts with zero per-hit dispose()', () => {
    const scene = new THREE.Scene();
    const fx = createQuarksFx(scene);
    const batchRenderer = findBatchRenderer(scene);

    expect(MAX_QUARKS_POOL).toBe(16);
    expect(batchRenderer.batches).toHaveLength(1);
    expect(batchRenderer.systemToBatchIndex.size).toBe(MAX_QUARKS_POOL);
    // 1 BatchedParticleRenderer + MAX_QUARKS_POOL ParticleEmitter objects.
    expect(scene.children).toHaveLength(1 + MAX_QUARKS_POOL);

    const initialSystems = new Set(batchRenderer.systemToBatchIndex.keys());
    expect(initialSystems.size).toBe(MAX_QUARKS_POOL);

    for (const sys of initialSystems) {
      expect(sys.paused).toBe(true);
      expect(sys.emitter.visible).toBe(false);
    }

    const disposeSpy = vi.spyOn(ParticleSystem.prototype, 'dispose');
    const restartSpy = vi.spyOn(ParticleSystem.prototype, 'restart');
    const stopSpy = vi.spyOn(ParticleSystem.prototype, 'stop');
    const addSystemSpy = vi.spyOn(BatchedParticleRenderer.prototype, 'addSystem');
    const deleteSystemSpy = vi.spyOn(BatchedParticleRenderer.prototype, 'deleteSystem');
    const sceneAddSpy = vi.spyOn(scene, 'add');
    const sceneRemoveSpy = vi.spyOn(scene, 'remove');

    try {
      // 50 consecutive hit bursts: first 25 staggered over time, next 25 fired in a single hot frame.
      for (let i = 0; i < 50; i++) {
        const isCrit = i % 3 === 0;
        const colorHex = isCrit ? 0xff2442 : 0x18e0d0;
        const count = isCrit ? 22 : 10;
        fx.burst(i * 0.5, 1.0, -i * 0.25, colorHex, count);

        if (i < 25) {
          fx.update(0.05);
          // Every few bursts, let active bursts expire so slots return to idle state and get reused.
          if (i % 5 === 4) {
            for (let step = 0; step < 12; step++) {
              fx.update(0.05);
            }
          }
        }
      }

      // Advance one frame to emit particles for the rapid burst wave.
      fx.update(0.016);

      // 50 burst() calls + 25 expired slots recycled via sys.stop() (which calls restart()).
      expect(stopSpy).toHaveBeenCalledTimes(25);
      expect(restartSpy).toHaveBeenCalledTimes(50 + 25);
      expect(disposeSpy).not.toHaveBeenCalled();
      expect(addSystemSpy).not.toHaveBeenCalled();
      expect(deleteSystemSpy).not.toHaveBeenCalled();
      expect(sceneAddSpy).not.toHaveBeenCalled();
      expect(sceneRemoveSpy).not.toHaveBeenCalled();

      // Pool size and exact ParticleSystem object identities remain bounded and unchanged.
      expect(batchRenderer.batches).toHaveLength(1);
      expect(batchRenderer.systemToBatchIndex.size).toBe(MAX_QUARKS_POOL);
      expect(scene.children).toHaveLength(1 + MAX_QUARKS_POOL);
      for (const sys of batchRenderer.systemToBatchIndex.keys()) {
        expect(initialSystems.has(sys)).toBe(true);
      }

      // After the rapid burst wave, all 16 slots are active and emitting particles.
      let activeCount = 0;
      let totalParticles = 0;
      for (const sys of initialSystems) {
        if (!sys.paused && sys.emitter.visible) {
          activeCount++;
          totalParticles += sys.particleNum;
        }
      }
      expect(activeCount).toBe(MAX_QUARKS_POOL);
      expect(totalParticles).toBeGreaterThan(0);

      // Verify the latest burst (i = 49: non-crit, x = 24.5, y = 1.0, z = -12.25, count = 10)
      // updated one of the pooled slots cleanly without allocating.
      const lastBurstSys = Array.from(initialSystems).find((sys) => {
        const pos = (sys.emitter as unknown as THREE.Object3D).position;
        return Math.abs(pos.x - 24.5) < 1e-6 && Math.abs(pos.z - -12.25) < 1e-6;
      }) as ParticleSystem | undefined;
      expect(lastBurstSys).toBeDefined();
      const scratch = new THREE.Color(0x18e0d0);
      const startColor = lastBurstSys?.startColor as ColorRange;
      expect(startColor.a.x).toBeCloseTo(scratch.r, 5);
      expect(startColor.a.y).toBeCloseTo(scratch.g, 5);
      expect(startColor.a.z).toBeCloseTo(scratch.b, 5);
      expect(lastBurstSys?.emissionBursts[0]?.count.genValue([], 0)).toBe(10);

      // Let all active bursts expire; slots return to paused/hidden with zero dispose() calls.
      for (let step = 0; step < 12; step++) {
        fx.update(0.05);
      }
      expect(stopSpy).toHaveBeenCalledTimes(25 + MAX_QUARKS_POOL);
      expect(disposeSpy).not.toHaveBeenCalled();
      for (const sys of initialSystems) {
        expect(sys.paused).toBe(true);
        expect(sys.emitter.visible).toBe(false);
        expect(sys.particleNum).toBe(0);
      }

      // Clean teardown disposes every pooled system and removes all children from scene.
      fx.dispose();
      expect(disposeSpy).toHaveBeenCalledTimes(MAX_QUARKS_POOL);
      expect(batchRenderer.systemToBatchIndex.size).toBe(0);
      expect(batchRenderer.batches).toHaveLength(0);
      expect(scene.children).toHaveLength(0);

      // Post-dispose calls are safe no-ops.
      fx.burst(0, 1, 0, 0xffffff, 12);
      fx.update(0.016);
      fx.dispose();
      expect(disposeSpy).toHaveBeenCalledTimes(MAX_QUARKS_POOL);
      expect(scene.children).toHaveLength(0);
    } finally {
      disposeSpy.mockRestore();
      restartSpy.mockRestore();
      stopSpy.mockRestore();
      addSystemSpy.mockRestore();
      deleteSystemSpy.mockRestore();
      sceneAddSpy.mockRestore();
      sceneRemoveSpy.mockRestore();
    }
  });
});

test('the actor effects group keeps its systems when primed before mounting', () => {
  const group = new THREE.Group();
  const pool = createQuarksFx(group);
  const scene = new THREE.Scene();
  scene.add(group);
  try {
    const renderer = findBatchRenderer(group);
    expect(renderer.systemToBatchIndex.size).toBe(MAX_QUARKS_POOL);
    pool.burst(0, 0, 0, 0xff0000, 8);
    pool.update(1 / 60);
    expect([...renderer.systemToBatchIndex.keys()].some((s) => s.particleNum === 8)).toBe(true);
  } finally {
    pool.dispose();
  }
});

test('idle ticks skip the batch and the last expiration clears drawn instances before sleeping', () => {
  const scene = new THREE.Scene();
  const fx = createQuarksFx(scene);
  const renderer = findBatchRenderer(scene);
  const update = vi.spyOn(renderer, 'update');
  const instances = () =>
    (renderer.batches[0]?.geometry as THREE.InstancedBufferGeometry | undefined)?.instanceCount;
  try {
    for (let i = 0; i < 60; i++) fx.update(1 / 60);
    expect(update).not.toHaveBeenCalled();
    for (let wave = 0; wave < 2; wave++) {
      for (let i = 0; i < MAX_QUARKS_POOL + 1; i++) fx.burst(i, 1, 1, 0xabcdef, 3);
      fx.update(1 / 60);
      expect(instances()).toBeGreaterThan(0);
      for (let i = 0; i < 40; i++) fx.update(1 / 60);
      expect(instances()).toBe(0);
      update.mockClear();
      for (let i = 0; i < 60; i++) fx.update(1 / 60);
      expect(update).not.toHaveBeenCalled();
    }
  } finally {
    update.mockRestore();
    fx.dispose();
  }
});
