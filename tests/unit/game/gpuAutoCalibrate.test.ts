// Scenario: First-boot GPU auto-calibration selects appropriate tier and respects overrides
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  type GpuCalibrationProbe,
  probeGpuFrameMs,
  runGpuAutoCalibration,
  selectCalibratedTier,
} from '../../../src/game/boot/gpuAutoCalibrate';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('selectCalibratedTier', () => {
  test('selects low for slow GPU or sluggish WebGL 2 profiles', () => {
    const slowWebGpu: GpuCalibrationProbe = {
      backend: 'webgpu',
      meanFrameMs: 18.5,
      dpr: 1,
      cores: 8,
      deviceMemoryGb: 16,
    };
    const sluggishWebGl2: GpuCalibrationProbe = {
      backend: 'webgl2',
      meanFrameMs: 11,
      dpr: 1,
      cores: 8,
      deviceMemoryGb: 8,
    };
    expect(selectCalibratedTier(slowWebGpu)).toBe('low');
    expect(selectCalibratedTier(sluggishWebGl2)).toBe('low');
  });

  test('selects low for constrained CPU cores or low device memory', () => {
    expect(
      selectCalibratedTier({
        backend: 'webgpu',
        meanFrameMs: 2.5,
        dpr: 1,
        cores: 2,
        deviceMemoryGb: 8,
      }),
    ).toBe('low');
    expect(
      selectCalibratedTier({
        backend: 'webgpu',
        meanFrameMs: 2.5,
        dpr: 1,
        cores: 8,
        deviceMemoryGb: 2,
      }),
    ).toBe('low');
  });

  test('selects high for fast discrete WebGPU profiles with sufficient CPU and memory', () => {
    expect(
      selectCalibratedTier({
        backend: 'webgpu',
        meanFrameMs: 3.2,
        dpr: 2,
        cores: 12,
        deviceMemoryGb: 16,
      }),
    ).toBe('high');
    expect(
      selectCalibratedTier({
        backend: 'webgpu',
        meanFrameMs: 4.5,
        dpr: 1,
        cores: 8,
        deviceMemoryGb: null,
      }),
    ).toBe('high');
  });

  test('selects mid for integrated WebGPU or fast WebGL 2 profiles', () => {
    expect(
      selectCalibratedTier({
        backend: 'webgpu',
        meanFrameMs: 6.5,
        dpr: 1.5,
        cores: 8,
        deviceMemoryGb: 8,
      }),
    ).toBe('mid');
    expect(
      selectCalibratedTier({
        backend: 'webgpu',
        meanFrameMs: 3.0,
        dpr: 1,
        cores: 4,
        deviceMemoryGb: 8,
      }),
    ).toBe('mid');
    expect(
      selectCalibratedTier({
        backend: 'webgl2',
        meanFrameMs: 4.0,
        dpr: 1,
        cores: 12,
        deviceMemoryGb: 16,
      }),
    ).toBe('mid');
  });
});

describe('probeGpuFrameMs', () => {
  test('renders up to 4 frames, skips frame 0 warm-up, and disposes temporary GPU resources', () => {
    const geometryDispose = vi.spyOn(THREE.BoxGeometry.prototype, 'dispose');
    const materialDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');
    const lightDispose = vi.spyOn(THREE.DirectionalLight.prototype, 'dispose');

    let nowMs = 100;
    const frameDurations = [25, 4, 6, 8];
    let frameIndex = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const render = vi.fn(() => {
      nowMs += frameDurations[frameIndex] ?? 0;
      frameIndex += 1;
    });

    const meanMs = probeGpuFrameMs({ render }, 80);

    expect(render).toHaveBeenCalledTimes(4);
    // Warm-up frame (25ms) skipped; mean of [4, 6, 8] = 6ms.
    expect(meanMs).toBeCloseTo(6, 5);
    expect(geometryDispose).toHaveBeenCalledOnce();
    expect(materialDispose).toHaveBeenCalledOnce();
    expect(lightDispose).toHaveBeenCalledOnce();
  });

  test('stops early when the wall-clock deadline is exceeded and still disposes resources', () => {
    const geometryDispose = vi.spyOn(THREE.BoxGeometry.prototype, 'dispose');
    const materialDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');
    const lightDispose = vi.spyOn(THREE.DirectionalLight.prototype, 'dispose');

    let nowMs = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const render = vi.fn(() => {
      nowMs += 45;
    });

    const meanMs = probeGpuFrameMs({ render }, 80);

    // Frame 0 takes 45ms (< 80ms), frame 1 takes 45ms (total 90ms >= 80ms) -> stops after 2 frames.
    expect(render).toHaveBeenCalledTimes(2);
    expect(meanMs).toBeCloseTo(45, 5);
    expect(geometryDispose).toHaveBeenCalledOnce();
    expect(materialDispose).toHaveBeenCalledOnce();
    expect(lightDispose).toHaveBeenCalledOnce();
  });
});

describe('runGpuAutoCalibration', () => {
  test('catches renderer errors and safely falls back to mid', () => {
    const geometryDispose = vi.spyOn(THREE.BoxGeometry.prototype, 'dispose');
    const materialDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');
    const lightDispose = vi.spyOn(THREE.DirectionalLight.prototype, 'dispose');

    const throwingRenderer = {
      render: vi.fn(() => {
        throw new Error('simulated WebGPU pipeline failure');
      }),
    };

    expect(runGpuAutoCalibration(throwingRenderer, 'webgpu')).toBe('mid');
    expect(geometryDispose).toHaveBeenCalledOnce();
    expect(materialDispose).toHaveBeenCalledOnce();
    expect(lightDispose).toHaveBeenCalledOnce();
  });

  test('combines probe timing and host hardware hints to select a tier', () => {
    let nowMs = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    vi.stubGlobal('navigator', { hardwareConcurrency: 12, deviceMemory: 16 });
    vi.stubGlobal('window', { devicePixelRatio: 1.5 });
    const fastRenderer = {
      render: vi.fn(() => {
        nowMs += 2;
      }),
    };

    expect(runGpuAutoCalibration(fastRenderer, 'webgpu')).toBe('high');
  });
});
