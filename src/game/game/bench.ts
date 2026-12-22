/** Measures frames one after the other. Timings go only into the result, never into a snapshot. */
import * as THREE from 'three/webgpu';
import type { Pipeline } from '../../engine/look';
import { type BenchCounts, type BenchResult, stats } from '../hooks';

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
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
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
  nextFrame(): Promise<unknown>;
  /** One step and one rendered frame. */
  work(): void;
  scene: THREE.Scene;
  renderer: THREE.WebGPURenderer;
  pipeline: Pick<Pipeline, 'samples'>;
}): Promise<BenchResult> {
  const { renderer } = deps;
  const cpu: number[] = [];
  const frame: number[] = [];
  let last = performance.now();
  for (let i = 0; i < deps.frames; i++) {
    await deps.nextFrame();
    const t0 = performance.now();
    deps.work();
    const t1 = performance.now();
    cpu.push(t1 - t0);
    frame.push(t1 - last);
    last = t1;
  }
  return {
    cpuMs: stats(cpu),
    frameMs: stats(frame),
    drawCalls: renderer.info.render.drawCalls,
    triangles: renderer.info.render.triangles,
    counts: countScene(deps.scene, renderer, deps.pipeline),
  };
}
