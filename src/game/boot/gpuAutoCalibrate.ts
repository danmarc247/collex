import { probeGpuFrameMs } from '../../engine/gpuProbe';
import type { TierName } from '../../engine/quality';
import type { Backend, Engine } from '../../engine/renderer';

export { probeGpuFrameMs };

export interface GpuCalibrationProbe {
  backend: Backend;
  meanFrameMs: number;
  dpr: number;
  cores: number;
  deviceMemoryGb: number | null;
}

/**
 * Pure deterministic heuristic mapping a lightweight GPU probe + hardware hints to an initial
 * quality tier on first boot.
 */
export function selectCalibratedTier(probe: GpuCalibrationProbe): TierName {
  if (
    probe.meanFrameMs > 18 ||
    probe.cores <= 2 ||
    (probe.deviceMemoryGb !== null && probe.deviceMemoryGb <= 2)
  ) {
    return 'low';
  }
  if (
    probe.backend === 'webgpu' &&
    probe.meanFrameMs <= 4.5 &&
    probe.cores >= 8 &&
    (probe.deviceMemoryGb === null || probe.deviceMemoryGb >= 8)
  ) {
    return 'high';
  }
  if (probe.backend === 'webgl2' && probe.meanFrameMs > 10) {
    return 'low';
  }
  return 'mid';
}

/**
 * Runs a bounded first-boot GPU calibration probe and selects an initial quality tier.
 * Any probe error is caught and falls back to `'mid'` so calibration can never break boot.
 */
export function runGpuAutoCalibration(
  renderer: Pick<Engine['renderer'], 'render'>,
  backend: Backend,
): TierName {
  try {
    const meanFrameMs = probeGpuFrameMs(renderer);
    const rawCores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined;
    const cores = typeof rawCores === 'number' && Number.isFinite(rawCores) && rawCores > 0 ? rawCores : 4;
    const rawMemory =
      typeof navigator !== 'undefined' ? (navigator as { deviceMemory?: number }).deviceMemory : undefined;
    const deviceMemoryGb =
      typeof rawMemory === 'number' && Number.isFinite(rawMemory) && rawMemory > 0 ? rawMemory : null;
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio : undefined;
    const dpr = typeof rawDpr === 'number' && Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;
    return selectCalibratedTier({ backend, meanFrameMs, dpr, cores, deviceMemoryGb });
  } catch {
    return 'mid';
  }
}
