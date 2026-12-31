import { expect, test, vi } from 'vitest';
import { arrivalWork } from '../../../src/game/game/arrivalWork';
import type { ViewContext } from '../../../src/game/view/types';
import { createSim } from '../../../src/sim/create';

const ctx = {} as ViewContext;
const fade = () => Promise.resolve();

test('the views of a level are not ready before its sounds and the figure are', async () => {
  const sim = createSim({ seed: 1 });
  const order: string[] = [];
  const later = (name: string) => () =>
    new Promise<void>((resolve) =>
      setTimeout(() => {
        order.push(name);
        resolve();
      }, 5),
    );
  const audio = { setScene: vi.fn(() => void order.push('scene')), ready: later('sounds') };
  await arrivalWork({ audio, figure: later('figure'), fade: later('fade') })(ctx, sim);
  expect(order[0]).toBe('scene');
  expect(order.slice(1).sort()).toEqual(['fade', 'figure', 'sounds']);
});

test('nothing that fails, or never ends, keeps the player out', async () => {
  vi.useFakeTimers();
  const sim = createSim({ seed: 1 });
  const view = arrivalWork({ audio: null, figure: () => new Promise(() => {}), fade })(ctx, sim);
  await vi.advanceTimersByTimeAsync(8000);
  await expect(view).resolves.toBeDefined();
  vi.useRealTimers();
  await arrivalWork({ audio: null, figure: () => Promise.reject(new Error('no file')), fade })(ctx, sim);
});

test('first-place preparation overlaps downloads and is consumed only once by the same level', async () => {
  const sim = createSim({ seed: 1 });
  const audio = { setScene: vi.fn(), ready: vi.fn(async () => {}) };
  const figure = vi.fn(async () => {});
  const work = arrivalWork({ audio, figure, fade });
  work.begin(sim);
  expect(audio.ready).toHaveBeenCalledTimes(1);
  expect(figure).toHaveBeenCalledTimes(1);
  await work(ctx, sim);
  expect(figure).toHaveBeenCalledTimes(1);
  expect(audio.ready).toHaveBeenCalledTimes(1);
  await work(ctx, sim);
  expect(audio.ready).toHaveBeenCalledTimes(2);
  work.begin(sim);
  await work(ctx, createSim({ seed: 2 }));
  expect(audio.ready).toHaveBeenCalledTimes(4);
});

test('the inventory can select its preload before the scene factories run', async () => {
  const { startQuality } = await import('../../../src/game/game/startHelpers');
  const { preloadKind } = await import('../../../src/game/hud/character/rigViewport/ahead');
  const set = (quality: 'low' | 'mid') =>
    startQuality({ settings: { quality }, testMode: false, backend: 'webgpu' } as Parameters<
      typeof startQuality
    >[0]);
  set('mid');
  expect(preloadKind()).toBe('files');
  set('low');
  expect(preloadKind()).toBe('none');
});

test('the optional preview deadline cannot release the level while audio is still loading', async () => {
  vi.useFakeTimers();
  try {
    let ready!: () => void;
    const pending = new Promise<void>((resolve) => {
      ready = resolve;
    });
    const work = arrivalWork({ audio: { setScene: vi.fn(), ready: () => pending }, figure: fade, fade });
    const released = vi.fn();
    const done = Promise.resolve(work(ctx, createSim({ seed: 8 }))).then(released);
    await vi.advanceTimersByTimeAsync(9000);
    expect(released).not.toHaveBeenCalled();
    ready();
    await done;
    expect(released).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});
