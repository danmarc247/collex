import { expect, test } from 'vitest';
import { createRng, deriveSeed } from '../../src/sim/core';

test('rng is a pure function of the seed', () => {
  const a = createRng(7);
  const b = createRng(7);
  expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
});

test('int stays inside its inclusive range', () => {
  const r = createRng(3);
  for (let i = 0; i < 500; i++) {
    const v = r.int(2, 5);
    expect(v).toBeGreaterThanOrEqual(2);
    expect(v).toBeLessThanOrEqual(5);
  }
});

test('domains derive different seeds', () => {
  expect(deriveSeed(7, 'loot')).not.toBe(deriveSeed(7, 'layout'));
  expect(deriveSeed(7, 'loot')).toBe(deriveSeed(7, 'loot'));
});
