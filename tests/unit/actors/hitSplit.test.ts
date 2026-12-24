/** openspec: hits-and-bosses-stay-visible, scenario "Colour split on white". */
import { afterEach, expect, test } from 'vitest';
import { hitSplit, setWhiteFloor } from '../../../src/game/view/actors/hitTone';

afterEach(() => setWhiteFloor(false));

test('a hit splits the colours of the picture at most a quarter as far on white floors', () => {
  setWhiteFloor(false);
  expect(hitSplit(0.6)).toBe(0.6);
  setWhiteFloor(true);
  expect(hitSplit(0.6)).toBeGreaterThan(0);
  expect(hitSplit(0.6)).toBeLessThanOrEqual(0.15);
});
