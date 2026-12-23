/** Measures frames one after the other. Timings go only into the result, never into a snapshot. */
import * as THREE from 'three/webgpu';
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

export async function runBench(deps: {
  frames: number;
  fatalSignal?: AbortSignal;
  viewport: Pick<Viewport, 'scale'>;
  nextFrame(): Promise<unknown>;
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
  let last = performance.now();
  for (let i = 0; i < deps.frames; i++) {
    await deps.nextFrame();
    fatalSignal?.throwIfAborted();
    const t0 = performance.now();
    const calls = renderer.info.render.calls;
    deps.step();
    const stepped = performance.now();
    fatalSignal?.throwIfAborted();
    deps.present();
    fatalSignal?.throwIfAborted();
    const t1 = performance.now();
    if (renderer.info.render.calls > calls && renderer.info.render.drawCalls > 0) {
      renderedFrames++;
      peakDrawCalls = Math.max(peakDrawCalls, renderer.info.render.drawCalls);
    }
    simStep.push(stepped - t0);
    cpu.push(t1 - t0);
    frame.push(t1 - last);
    last = t1;
  }
  return {
    adaptiveScale: deps.viewport.scale,
    simStepMs: stats(simStep),
    renderedFrames,
    peakDrawCalls,
    cpuMs: stats(cpu),
    frameMs: stats(frame),
    drawCalls: renderer.info.render.drawCalls,
    triangles: renderer.info.render.triangles,
    counts: countScene(deps.scene, renderer, deps.pipeline),
  };
}
