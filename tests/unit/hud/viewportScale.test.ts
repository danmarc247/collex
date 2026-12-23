import { expect, test } from 'vitest';
import { effectiveScale, hudViewScale, isCompact } from '../../../src/game/hud/viewportScale';

test.each([
  [320, 180, 0.8, true],
  [640, 360, 0.8, true],
  [1280, 720, 1, false],
  [1920, 1080, 1.3, false],
  [2560, 1440, 1.5, false],
  [3840, 2160, 1.9, false],
  [7680, 4320, 2, false],
  [1920, 480, 0.8, false],
  [1024, 1440, 0.9, false],
] as const)('Auto at %ix%i', (width, height, expected, compact) => {
  const scale = hudViewScale(width, height);
  expect(scale).toBe(expected);
  expect(isCompact(width, height, scale)).toBe(compact);
});

test('scaling works without a window and rounds to the nearest tenth', () => {
  expect(typeof window).toBe('undefined');
  for (let i = 0; i < 1000; i++) expect(hudViewScale(1920, 1080)).toBe(1.3);
  expect(hudViewScale(1388, 1000)).toBe(1);
  expect(hudViewScale(1389, 1000)).toBe(1.1);
});

test('text multiplies the automatic or chosen scale and clamps at both limits', () => {
  expect(effectiveScale(1.9, 1.2, 1)).toBe(1.2);
  expect(effectiveScale(1, 'auto', 1.3)).toBe(1.3);
  expect(effectiveScale(1, 2, 1.3)).toBe(2.6);
  expect(effectiveScale(0.8, 'auto', 0.85)).toBe(0.7);
  expect(effectiveScale(1.9, 2, 2)).toBe(2.6);
});

test('compact mode uses either logical dimension and excludes equality', () => {
  expect(isCompact(1280, 720, 1.3)).toBe(true);
  expect(isCompact(1000, 560, 1)).toBe(false);
  expect(isCompact(999, 560, 1)).toBe(true);
  expect(isCompact(1000, 559, 1)).toBe(true);
});
