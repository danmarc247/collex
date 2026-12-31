import { expect, it, vi } from 'vitest';
import { settleArrival } from '../../../src/game/game/settleArrival';

it('keeps the reveal covered until a late stall clears and the GPU finishes', async () => {
  let t = 0;
  let frames = 0;
  const drain = vi.fn(async () => {});
  await settleArrival(
    async () => {
      t += ++frames === 7 ? 110 : 16;
      return t;
    },
    () => true,
    drain,
  );
  expect(frames).toBeGreaterThanOrEqual(17);
  expect(drain).toHaveBeenCalledTimes(2);
});
it('bounds extra work on slow devices and stops on disposal', async () => {
  let t = 0;
  const next = async () => {
    t += 70;
    return t;
  };
  await settleArrival(
    next,
    () => true,
    async () => {},
  );
  expect(t).toBeLessThan(1100);
  const draw = vi.fn(() => false);
  const drain = vi.fn(async () => {});
  await settleArrival(next, draw, drain);
  expect(draw).toHaveBeenCalledOnce();
  expect(drain).not.toHaveBeenCalled();
});
