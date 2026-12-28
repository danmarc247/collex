/**
 * Regression tests for WebGpuComputeParticles multi-burst queueing (zero dropped bursts,
 * uDt = 0 on extra bursts so particles do not double-integrate) and GPU resource disposal.
 */
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';

const capturedUniforms = vi.hoisted(() => [] as Array<{ value: unknown }>);
vi.mock('three/tsl', async (importOriginal) => {
  const mod = await importOriginal<typeof import('three/tsl')>();
  return {
    ...mod,
    uniform(initial: unknown, ...rest: unknown[]) {
      const node = (mod.uniform as (v: unknown, ...a: unknown[]) => { value: unknown })(initial, ...rest);
      capturedUniforms.push(node);
      return node;
    },
  };
});

import { createWebGpuComputeParticles } from '../../../src/game/view/fx/computeParticles';

afterEach(() => {
  vi.restoreAllMocks();
  capturedUniforms.length = 0;
});

describe('WebGpuComputeParticles multi-burst queue & GPU disposal', () => {
  test('dispatches every queued burst in one frame with uDt = 0 for extra bursts, then advances normally next frame', () => {
    interface DispatchSnap {
      dt: number;
      origin: number[];
      start: number;
      count: number;
      seed: number;
    }
    const dispatches: DispatchSnap[] = [];
    const compute = vi.fn(() => {
      // Uniform creation order in computeParticles.ts: uDt, uBurstOrigin, uBurstStart, uBurstCount, uBurstSeed.
      const [uDt, uOrigin, uStart, uCount, uSeed] = capturedUniforms;
      dispatches.push({
        dt: uDt?.value as number,
        origin: (uOrigin?.value as THREE.Vector3 | undefined)?.toArray() ?? [],
        start: uStart?.value as number,
        count: uCount?.value as number,
        seed: uSeed?.value as number,
      });
    });
    const renderer = {
      backend: { isWebGLBackend: false },
      compute,
    } as unknown as THREE.WebGPURenderer;

    const layer = createWebGpuComputeParticles(renderer, 128);
    expect(layer).not.toBeNull();
    if (!layer) return;

    layer.burst(1, 2, 3, 10);
    layer.burst(7, 8, 9, 14);
    layer.burst(-4, 0.5, 6, 8);
    layer.update(1 / 60, false);

    expect(compute).toHaveBeenCalledTimes(3);
    expect(dispatches[0]).toEqual({ dt: 1 / 60, origin: [1, 2, 3], start: 0, count: 10, seed: 1 });
    expect(dispatches[1]).toEqual({ dt: 0, origin: [7, 8, 9], start: 10, count: 14, seed: 2 });
    expect(dispatches[2]).toEqual({ dt: 0, origin: [-4, 0.5, 6], start: 24, count: 8, seed: 3 });

    // Next frame with no new bursts advances existing particles once with uBurstCount = 0.
    layer.update(1 / 60, false);
    expect(compute).toHaveBeenCalledTimes(4);
    expect(dispatches[3]).toMatchObject({ dt: 1 / 60, count: 0 });

    // Overflowing the 16-entry ring buffer caps dispatches to 16 and keeps the newest bursts.
    dispatches.length = 0;
    for (let i = 0; i < 20; i++) layer.burst(i, 1, 0, 4);
    layer.update(1 / 60, false);
    expect(dispatches).toHaveLength(16);
    expect(dispatches[0]?.origin[0]).toBe(4);
    expect(dispatches[0]?.dt).toBe(1 / 60);
    expect(dispatches[15]?.origin[0]).toBe(19);
    expect(dispatches[15]?.dt).toBe(0);

    // Dispose cleans up posAgeAttr, velLifeAttr, and computeNode.
    const attrDispose = vi.spyOn(THREE.BufferAttribute.prototype, 'dispose');
    const computeDispose = vi.spyOn(layer.computeNode, 'dispose');
    layer.dispose();
    expect(computeDispose).toHaveBeenCalledOnce();
    const storageDisposes = attrDispose.mock.contexts.filter(
      (ctx) => ctx instanceof THREE.StorageInstancedBufferAttribute,
    );
    expect(storageDisposes).toHaveLength(2);
  });
});
