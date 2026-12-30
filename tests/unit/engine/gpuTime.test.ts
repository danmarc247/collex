import type * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createGpuFrameTimer, createGpuMeter, spreadOf } from '../../../src/engine/gpuTime';
import { runBench } from '../../../src/game/game/bench';

/** A renderer whose timer queries answer with `deltas`, one for each measured frame. */
function fakeRenderer(deltas: readonly (number | null)[] | null) {
  let frame = 0;
  const info = { render: { calls: 0, drawCalls: 1, triangles: 1 }, memory: { geometries: 0, textures: 0 } };
  const renderer = {
    _initialized: true,
    info,
    getDrawingBufferSize: () => ({ x: 1, y: 1 }),
    getPixelRatio: () => 1,
    backend: {
      hasTimestamp: deltas !== null,
      beginTimer: () => ({ frame: frame++ }),
      endTimer: async (timer: { frame: number }) => {
        const delta = deltas?.[timer.frame] ?? null;
        return delta === null ? null : { start: null, end: null, delta };
      },
    },
  };
  return renderer as unknown as THREE.WebGPURenderer;
}

function bench(renderer: THREE.WebGPURenderer, frames: number) {
  let shown = 0;
  return runBench({
    frames,
    viewport: { scale: 1 },
    nextFrame: async () => (shown += 16),
    step: () => {},
    present: () => void renderer.info.render.calls++,
    scene: { traverse: () => {} } as unknown as THREE.Scene,
    renderer,
    pipeline: { samples: 0 },
  });
}

// Scenario: Measured frame
test('the benchmark reports the median graphics card time and its spread next to the processor time', async () => {
  const result = await bench(fakeRenderer([3, 4, 5, 6, 40]), 5);
  expect(result.gpuMs).toMatchObject({ median: 5, worst: 40, spread: 2 });
  expect(result.cpuMs.median).toBeGreaterThanOrEqual(0);
});

test('frames without a result or without a drawing do not count as fast frames', async () => {
  const result = await bench(fakeRenderer([4, null, 0, 4]), 4);
  expect(result.gpuMs).toMatchObject({ mean: 4, median: 4, spread: 0 });
});

// Scenario: No timer in the browser
test('without a timer the benchmark and the overlay say that the time is not available', async () => {
  const renderer = fakeRenderer(null);
  expect(createGpuFrameTimer(renderer)).toBeNull();
  const result = await bench(renderer, 3);
  expect(result.gpuMs).toBe('not available');
  expect(result.renderedFrames).toBe(3);
  const meter = createGpuMeter(renderer);
  meter.begin();
  meter.end();
  expect(meter.text()).toBe('GPU not available');
});

test('a timer that answers nothing is reported as not available', async () => {
  expect((await bench(fakeRenderer([null, null]), 2)).gpuMs).toBe('not available');
});

test('the overlay shows the median of the last frames and how much they scatter', async () => {
  const meter = createGpuMeter(fakeRenderer([90, 3, 4, 5, 6]), 4);
  expect(meter.text()).toBe('GPU …');
  for (let i = 0; i < 5; i++) {
    meter.begin();
    meter.begin();
    meter.end();
    meter.end();
  }
  await new Promise((r) => setTimeout(r, 0));
  expect(meter.text()).toBe('GPU 5.0 ms ±1.0');
  expect(spreadOf([])).toBe(0);
});
