import { afterEach, expect, test, vi } from 'vitest';
import { runBench } from '../../../src/game/game/bench';

afterEach(() => vi.restoreAllMocks());

/** Runs the benchmark on a fake display: `shown` are frame times, `work` the script time of each frame. */
async function measure(shown: readonly number[], work: readonly number[]) {
  let now = 0;
  let frame = 0;
  let drawn = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const info = { render: { calls: 0, drawCalls: 1, triangles: 1 }, memory: { geometries: 0, textures: 0 } };
  const result = await runBench({
    frames: work.length,
    viewport: { scale: 1 },
    nextFrame: async () => {
      const at = shown[frame++] as number;
      now = Math.max(now, at);
      return at;
    },
    step: () => {},
    present: () => {
      now += work[drawn++] as number;
      info.render.calls++;
    },
    scene: { traverse: () => {} },
    renderer: { info, getDrawingBufferSize: () => ({ x: 1, y: 1 }), getPixelRatio: () => 1 },
    pipeline: { samples: 0 },
  } as unknown as Parameters<typeof runBench>[0]);
  return { result, frames: frame };
}

test('uneven script time on a steady display is not reported as a late frame', async () => {
  const { result } = await measure([0, 16, 32, 48, 64], [4, 12, 4, 12]);
  expect(result.frameMs).toMatchObject({ mean: 16, p95: 16, worst: 16 });
  expect(result.cpuMs.worst).toBe(12);
});

test('a missed display frame is reported with its full interval', async () => {
  const { result } = await measure([0, 16, 32, 80, 96], [4, 40, 4, 4]);
  expect(result.frameMs.worst).toBe(48);
  expect(result.renderedFrames).toBe(4);
});

test('reading the counters with no frames does not wait for the display', async () => {
  expect((await measure([], [])).frames).toBe(0);
});
