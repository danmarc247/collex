/**
 * Time the graphics card needs for a frame, from three's `GPUTimer`. The result of a frame arrives
 * some frames later. A browser without timer queries gives no number, and callers say so.
 *
 * The time runs from the start of the first pass to the end of the last one. Where the processor
 * hands passes over slowly, the wait between them counts too, so compare it with the processor time.
 */
import * as THREE from 'three/webgpu';

export const GPU_TIME_UNAVAILABLE = 'not available';

export interface GpuFrameTimer {
  begin(): void;
  /** Milliseconds, or null when the time could not be read. 0 when the frame drew nothing. */
  end(): Promise<number | null>;
}

/** Null when this browser and backend cannot time the graphics card. */
export function createGpuFrameTimer(renderer: THREE.WebGPURenderer): GpuFrameTimer | null {
  // Only the concrete backends declare it in the types.
  const backend = renderer.backend as { hasTimestamp?: boolean } | undefined;
  if (backend?.hasTimestamp !== true) return null;
  const timer = new THREE.GPUTimer(renderer);
  return {
    begin: () => timer.begin(),
    end: async () => (await timer.end())?.delta ?? null,
  };
}

export interface GpuMeter {
  begin(): void;
  end(): void;
  /** For the overlay: median and half the range of the middle half of the last frames, or "not available". */
  text(): string;
}

function quantile(sorted: readonly number[], at: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * at))] ?? 0;
}

/** Width of the middle half of the values: how much a measurement scatters without its outliers. */
export function spreadOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return quantile(sorted, 0.75) - quantile(sorted, 0.25);
}

/** Rolling time of the last `samples` frames, for a display that stays on. */
export function createGpuMeter(renderer: THREE.WebGPURenderer, samples = 60): GpuMeter {
  const timer = createGpuFrameTimer(renderer);
  const recent: number[] = [];
  let next = 0;
  let open = false;
  let failed = timer === null;
  const keep = (ms: number | null): void => {
    if (ms === null) failed = true;
    else if (ms > 0) {
      failed = false;
      recent[next] = ms;
      next = (next + 1) % samples;
    }
  };
  return {
    begin() {
      if (!timer || open) return;
      open = true;
      timer.begin();
    },
    end() {
      if (!timer || !open) return;
      open = false;
      void timer.end().then(keep, () => keep(null));
    },
    text() {
      if (failed) return `GPU ${GPU_TIME_UNAVAILABLE}`;
      if (recent.length === 0) return 'GPU …';
      const sorted = [...recent].sort((a, b) => a - b);
      return `GPU ${quantile(sorted, 0.5).toFixed(1)} ms ±${(spreadOf(sorted) / 2).toFixed(1)}`;
    },
  };
}
