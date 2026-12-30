/** The one proportion table of the minor figures (openspec: minor-figure-look). */
import { expect, test } from 'vitest';
import lean from '../../../src/game/view/actors/leanProportions.json';

const { bones, crown, chin } = lean;
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)));

// Scenario: Proportions of every walking figure (the table; the drawn figures: minorFigures.browser.test.ts)
test('hip at half the height, a head of at most 0.16, legs and arms of a grown person', () => {
  const hip = (bones.upperleg[1] ?? 0) / crown;
  expect(hip).toBeGreaterThanOrEqual(0.46);
  expect(hip).toBeLessThanOrEqual(0.54);
  expect((crown - chin) / crown).toBeLessThanOrEqual(0.16);
  const thigh = far(bones.upperleg, bones.lowerleg);
  const shin = far(bones.lowerleg, bones.foot);
  expect(thigh / shin).toBeGreaterThan(0.95);
  expect(thigh / shin).toBeLessThan(1.15);
  const upper = far(bones.upperarm, bones.lowerarm);
  const fore = far(bones.lowerarm, bones.wrist);
  expect(upper / fore).toBeGreaterThan(1);
  expect(upper / fore).toBeLessThan(1.25);
  // Hanging, the hand ends between hip and knee.
  const hand = (bones.upperarm[1] ?? 0) - upper - fore - 0.15;
  expect(hand).toBeLessThan(bones.upperleg[1] ?? 0);
  expect(hand).toBeGreaterThan(bones.lowerleg[1] ?? 0);
});
