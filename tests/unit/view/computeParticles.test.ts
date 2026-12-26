// Scenario: WebGPU compute particles build cleanly on WebGPU and degrade safely on WebGL 2
import type * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import {
  createWebGpuComputeParticles,
  isWebGpuComputeSupported,
} from '../../../src/game/view/fx/computeParticles';

function mockWebGlRenderer(): THREE.WebGPURenderer {
  return {
    backend: { isWebGLBackend: true },
    compute: vi.fn(),
  } as unknown as THREE.WebGPURenderer;
}

function mockWebGpuRenderer(): { renderer: THREE.WebGPURenderer; compute: ReturnType<typeof vi.fn> } {
  const compute = vi.fn();
  const renderer = {
    backend: { isWebGLBackend: false },
    compute,
  } as unknown as THREE.WebGPURenderer;
  return { renderer, compute };
}

describe('WebGPU compute particles', () => {
  it('detects WebGPU compute support and rejects null, undefined, and WebGL 2 backends', () => {
    expect(isWebGpuComputeSupported(null)).toBe(false);
    expect(isWebGpuComputeSupported(undefined)).toBe(false);
    expect(isWebGpuComputeSupported(mockWebGlRenderer())).toBe(false);
    expect(
      isWebGpuComputeSupported({ backend: { isWebGLBackend: false } } as unknown as THREE.WebGPURenderer),
    ).toBe(false);

    const { renderer } = mockWebGpuRenderer();
    expect(isWebGpuComputeSupported(renderer)).toBe(true);
  });

  it('returns null with zero GPU allocations on WebGL 2 fallback', () => {
    expect(createWebGpuComputeParticles(null)).toBeNull();
    expect(createWebGpuComputeParticles(mockWebGlRenderer())).toBeNull();
  });

  it('builds mesh and computeNode, dispatches compute on burst+update, respects reducedMotion, and disposes', () => {
    const { renderer, compute } = mockWebGpuRenderer();
    const layer = createWebGpuComputeParticles(renderer, 128);
    expect(layer).not.toBeNull();
    if (!layer) return;

    expect(layer.capacity).toBe(128);
    expect(layer.mesh.isInstancedMesh).toBe(true);
    expect(layer.mesh.count).toBe(128);
    expect(layer.computeNode.isComputeNode).toBe(true);
    expect(layer.active).toBe(false);

    // Idle update does not dispatch GPU compute work.
    layer.update(1 / 60, false);
    expect(compute).not.toHaveBeenCalled();

    // Burst activates the layer and update dispatches computeNode.
    layer.burst(2, 1, -3, 24);
    expect(layer.active).toBe(true);
    layer.update(1 / 60, false);
    expect(compute).toHaveBeenCalledTimes(1);
    expect(compute).toHaveBeenCalledWith(layer.computeNode);

    // Reduced motion skips compute dispatch.
    layer.update(1 / 60, true);
    expect(compute).toHaveBeenCalledTimes(1);
    expect(layer.mesh.visible).toBe(false);

    // Dispose cleans up and prevents further compute dispatches.
    layer.dispose();
    expect(layer.active).toBe(false);
    layer.burst(0, 1, 0, 16);
    layer.update(1 / 60, false);
    expect(compute).toHaveBeenCalledTimes(1);
  });
});
