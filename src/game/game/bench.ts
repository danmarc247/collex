/** Measures frames one after the other. Timings go only into the result, never into a snapshot. */
import * as THREE from 'three/webgpu';
import { createGpuFrameTimer, GPU_TIME_UNAVAILABLE, spreadOf } from '../../engine/gpuTime';
import type { Pipeline } from '../../engine/look';
import { type BenchCounts, type BenchResult, stats } from '../hooks';
import type { Viewport } from './viewport';

const drawingBuffer = new THREE.Vector2();

function countScene(
  scene: THREE.Scene,
  renderer: THREE.WebGPURenderer,
  pipeline: Pick<Pipeline, 'samples'>,
): BenchCounts {
  let objects = 0;
  let skinned = 0;
  scene.traverse((o) => {
    objects++;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned++;
  });
  const size = renderer.getDrawingBufferSize(drawingBuffer);
  return {
    objects,
    skinned,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    width: size.x,
    height: size.y,
    pixelRatio: renderer.getPixelRatio(),
    samples: pipeline.samples,
  };
}

/** Results of timer queries arrive with later frames. A lost one must not hold the benchmark forever. */
const GPU_WAIT_FRAMES = 120;

async function gpuStats(
  pending: readonly Promise<number | null>[],
  nextFrame: () => Promise<number>,
): Promise<BenchResult['gpuMs']> {
  const values: number[] = [];
  let open = pending.length;
  for (const result of pending) {
    void result.then(
      (ms) => {
        open--;
        if (ms !== null && ms > 0) values.push(ms);
      },
      () => open--,
    );
  }
  for (let i = 0; open > 0 && i < GPU_WAIT_FRAMES; i++) await nextFrame();
  if (values.length === 0) return GPU_TIME_UNAVAILABLE;
  return { ...stats(values), spread: spreadOf(values) };
}

export async function runBench(deps: {
  frames: number;
  fatalSignal?: AbortSignal;
  viewport: Pick<Viewport, 'scale'>;
  /** Resolves with the display time of the frame, as `requestAnimationFrame` reports it. */
  nextFrame(): Promise<number>;
  step(): void;
  present(): void;
  scene: THREE.Scene;
  renderer: THREE.WebGPURenderer;
  pipeline: Pick<Pipeline, 'samples'>;
}): Promise<BenchResult> {
  const { renderer, fatalSignal } = deps;
  fatalSignal?.throwIfAborted();
  let renderedFrames = 0;
  let peakDrawCalls = 0;
  const simStep: number[] = [];
  const cpu: number[] = [];
  const frame: number[] = [];
  const gpuTimer = createGpuFrameTimer(renderer);
  const gpu: Promise<number | null>[] = [];
  // Intervals between displayed frames. Timing from the end of the script work instead would count
  // a frame with more work as late even when it reached the screen on time.
  let last = deps.frames > 0 ? await deps.nextFrame() : 0;
  for (let i = 0; i < deps.frames; i++) {
    const shown = await deps.nextFrame();
    fatalSignal?.throwIfAborted();
    const t0 = performance.now();
    const calls = renderer.info.render.calls;
    gpuTimer?.begin();
    deps.step();
    const stepped = performance.now();
    fatalSignal?.throwIfAborted();
    deps.present();
    if (gpuTimer) gpu.push(gpuTimer.end());
    fatalSignal?.throwIfAborted();
    const t1 = performance.now();
    if (renderer.info.render.calls > calls && renderer.info.render.drawCalls > 0) {
      renderedFrames++;
      peakDrawCalls = Math.max(peakDrawCalls, renderer.info.render.drawCalls);
    }
    simStep.push(stepped - t0);
    cpu.push(t1 - t0);
    frame.push(shown - last);
    last = shown;
  }
  const counted = {
    drawCalls: renderer.info.render.drawCalls,
    triangles: renderer.info.render.triangles,
    counts: countScene(deps.scene, renderer, deps.pipeline),
  };
  return {
    adaptiveScale: deps.viewport.scale,
    simStepMs: stats(simStep),
    renderedFrames,
    peakDrawCalls,
    cpuMs: stats(cpu),
    frameMs: stats(frame),
    gpuMs: await gpuStats(gpu, deps.nextFrame),
    ...counted,
  };
}
