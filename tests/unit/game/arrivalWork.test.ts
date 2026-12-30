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
