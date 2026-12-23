import { expect, test } from 'vitest';
import { measureExposure, referenceInBudget } from '../../../scripts/exposure';

test('count grey values at both clipping thresholds and measure the full image', () => {
  expect(measureExposure(Uint8Array.of(0, 2, 3, 252, 253, 255))).toEqual({
    mean: 127.5,
    crushed: 100 / 3,
    clipped: 100 / 3,
  });
  expect(() => measureExposure(new Uint8Array())).toThrow();
});

test('the reference guard includes the luminance endpoints and excludes the clipping limits', () => {
  const clean = { mean: 90, clipped: 0.99, crushed: 1.99 };
  expect(referenceInBudget(clean)).toBe(true);
  expect(referenceInBudget({ ...clean, mean: 160 })).toBe(true);
  expect(referenceInBudget({ ...clean, mean: 89.99 })).toBe(false);
  expect(referenceInBudget({ ...clean, mean: 160.01 })).toBe(false);
  expect(referenceInBudget({ ...clean, clipped: 1 })).toBe(false);
  expect(referenceInBudget({ ...clean, crushed: 2 })).toBe(false);
});
