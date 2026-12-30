/** The text a counting number shows on its way. */
import { expect, test } from 'vitest';
import { textBetween } from '../../../src/game/hud/menuMotion/value';

test('every number of the new text starts at its old value and keeps its own decimals', () => {
  expect(textBetween('100 / 120', '140 / 180', 0)).toBe('100 / 120');
  expect(textBetween('100 / 120', '140 / 180', 0.5)).toBe('120 / 150');
  expect(textBetween('4.0 s', '8.5 s', 0.5)).toBe('6.3 s');
});

test('the end is exactly the new text, and a number without an old partner is written at once', () => {
  expect(textBetween('12', '15.8 ×2', 1)).toBe('15.8 ×2');
  expect(textBetween('12', '14 ×3', 0)).toBe('12 ×3');
  expect(textBetween('EMPTY', 'Self', 0)).toBe('Self');
});
