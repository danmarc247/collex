/** Spec world-space-ui: what the camera looks at closely is sharp, not the hero in front of it. */
import { expect, test } from 'vitest';
import { pictureFocus } from '../../../src/game/game/pictureFocus';

const camera = { x: 0, y: 0.9, z: 10 };

// Scenario: Reading the terminal
test('the picture is sharp at the hero, or at what the camera looks at closely', () => {
  expect(pictureFocus(camera, { x: 0, z: 4 }, null)).toBeCloseTo(6);
  expect(pictureFocus(camera, { x: 0, z: 9 }, { x: 0, y: 0.9, z: 2 })).toBeCloseTo(8);
});
