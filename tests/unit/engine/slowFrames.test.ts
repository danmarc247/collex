import { expect, test } from 'vitest';
import { createSlowFrames } from '../../../src/engine/slowFrames';

/** Seconds of play until the detector speaks up, or null within `limit` seconds. */
function firesAfter(next: (i: number) => number, limit = 60, slow = createSlowFrames()): number | null {
  let t = 0;
  for (let i = 0; t < limit * 1000; i++) {
    const ms = next(i);
    t += ms;
    if (slow.frame(ms)) return t / 1000;
  }
  return null;
}

test('below 20 frames a second for 10 seconds is slow, not earlier', () => {
  const after = firesAfter(() => 60);
  expect(after).toBeGreaterThanOrEqual(10);
  expect(after).toBeLessThan(11);
});

test('20 frames a second and more is never slow', () => {
  expect(firesAfter(() => 50)).toBeNull();
  expect(firesAfter(() => 1000 / 60)).toBeNull();
});

test('frames longer than a second are slow too', () => {
  expect(firesAfter(() => 1500)).not.toBeNull();
});

test('a good second in between starts the ten seconds again', () => {
  // 9 slow seconds of 100 ms frames, then 2 quick ones.
  expect(firesAfter((i) => (i % 210 < 90 ? 100 : 1000 / 60), 120)).toBeNull();
});

test('one quick frame among slow ones changes nothing', () => {
  expect(firesAfter((i) => (i % 10 === 0 ? 10 : 100))).not.toBeNull();
});

test('a computer that wakes up after a minute is not slow', () => {
  expect(createSlowFrames().frame(60_000)).toBe(false);
});

test('reset forgets the slow seconds', () => {
  const slow = createSlowFrames();
  expect(firesAfter(() => 100, 9.5, slow)).toBeNull();
  slow.reset();
  expect(firesAfter(() => 100, 9.5, slow)).toBeNull();
});
