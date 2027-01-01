import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { shareDevice, sharedDevice, startOnShared } from '../../../src/engine/sharedDevice';
import {
  CALM_MS,
  createRigPreload,
  type RigPreloadKind,
  rigPreloadKind,
  rigReleased,
  smoothFrames,
} from '../../../src/game/hud/inventory/rigPreload';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  shareDevice({ backend: {} });
});

const loads = () => ({ files: vi.fn(async () => {}), figure: vi.fn(async () => {}) });

// Scenario: Play goes first
test('nothing is prepared before play and in its first seconds, and only once afterwards', async () => {
  const load = loads();
  const preload = createRigPreload(() => 'figure', load);
  for (const flow of ['title', 'loading']) preload.update(flow);
  await vi.advanceTimersByTimeAsync(CALM_MS * 5);
  expect(load.figure).not.toHaveBeenCalled();
  preload.update('playing');
  await vi.advanceTimersByTimeAsync(CALM_MS - 100);
  preload.update('playing');
  expect(load.figure).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2000);
  preload.update('playing');
  await vi.advanceTimersByTimeAsync(CALM_MS * 5);
  expect(load.figure).toHaveBeenCalledOnce();
  expect(load.files).not.toHaveBeenCalled();
});

test('leaving the game cancels it', async () => {
  const load = loads();
  const preload = createRigPreload(() => 'figure', load);
  preload.update('playing');
  preload.dispose();
  await vi.advanceTimersByTimeAsync(CALM_MS * 5);
  expect(load.figure).not.toHaveBeenCalled();
});

// Scenario: Device decides how much is prepared
test.each<[boolean, boolean, RigPreloadKind]>([
  [true, true, 'figure'],
  [true, false, 'files'],
  [false, true, 'none'],
  [false, false, 'none'],
])('drawn line %s, shared device %s: %s', async (contours, shared, kind) => {
  expect(rigPreloadKind(contours, shared)).toBe(kind);
  const load = loads();
  const preload = createRigPreload(() => kind, load);
  preload.update('playing');
  await vi.advanceTimersByTimeAsync(CALM_MS + 2000);
  expect(load.figure).toHaveBeenCalledTimes(kind === 'figure' ? 1 : 0);
  expect(load.files).toHaveBeenCalledTimes(kind === 'files' ? 1 : 0);
});

test('only a low device that is short of memory gives the figure back', () => {
  expect([
    rigReleased(false, 4),
    rigReleased(false, 8),
    rigReleased(false, undefined),
    rigReleased(true, 2),
  ]).toEqual([true, false, false, false]);
});

test('a second renderer starts on the device of the game and leaves its error listener alone', async () => {
  const listener = () => {};
  const device = { onuncapturederror: listener } as unknown as GPUDevice;
  shareDevice({ backend: { device } });
  expect(sharedDevice()).toBe(device);
  await startOnShared(async () => {
    device.onuncapturederror = () => {};
  });
  expect(device.onuncapturederror).toBe(listener);
  shareDevice({ backend: {} });
  expect(sharedDevice()).toBeUndefined();
});

// Scenario: Play goes first
test('a stall starts the wait for smooth frames again, and a slow device does not wait for ever', async () => {
  const frames = (gaps: number[]) => {
    let at = 0;
    let i = 0;
    const next = async () => (at += gaps[i++ % gaps.length] as number);
    return { next, at: () => at };
  };
  const smooth = frames([10]);
  await smoothFrames(100, 5000, smooth.next);
  expect(smooth.at()).toBe(110);
  const stalled = frames([10, 10, 10, 9000, ...Array(50).fill(10)]);
  await smoothFrames(100, 60_000, stalled.next);
  expect(stalled.at()).toBe(9130);
  const slow = frames([200]);
  await smoothFrames(100, 5000, slow.next);
  expect(slow.at()).toBe(5200);
});

// Scenario: Behind the loading screen
test('behind a loading screen it is prepared at once, and play finds nothing left to do', async () => {
  const load = loads();
  const preload = createRigPreload(() => 'figure', load);
  await preload.now();
  expect(load.figure).toHaveBeenCalledOnce();
  preload.update('playing');
  await preload.now();
  await vi.advanceTimersByTimeAsync(CALM_MS * 10);
  expect(load.figure).toHaveBeenCalledOnce();
});

test.each([100, CALM_MS + 100])('loading takes over a scheduled figure after %i ms', async (delay) => {
  const load = loads();
  const preload = createRigPreload(() => 'figure', load);
  preload.update('playing');
  await vi.advanceTimersByTimeAsync(delay);
  await preload.now();
  expect(load.figure).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(CALM_MS * 3);
  expect(load.figure).toHaveBeenCalledOnce();
});

test('a second arrival waits for an in-flight upload', async () => {
  const load = loads();
  let complete!: () => void;
  const upload = new Promise<void>((resolve) => {
    complete = resolve;
  });
  load.figure.mockReturnValue(upload);
  const preload = createRigPreload(() => 'figure', load);
  const first = preload.now();
  const ready = vi.fn();
  const next = preload.now().then(ready);
  await vi.advanceTimersByTimeAsync(1);
  expect(ready).not.toHaveBeenCalled();
  complete();
  await Promise.all([first, next]);
  expect(load.figure).toHaveBeenCalledOnce();
});
