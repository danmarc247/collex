import { Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { chain, type Skin } from '../../../src/game/view/actors/hero-geo';

function influence([a, wa, b, wb]: Skin, bone: number) {
  expect(wa + wb).toBeCloseTo(1);
  return (a === bone ? wa : 0) + (b === bone ? wb : 0);
}

test('the two segments share a joint evenly and continuously across the blend band', () => {
  const skin = chain([new Vector3(0, -1), new Vector3(), new Vector3(0, 1)], [3, 5], 0.05);
  const weight = (y: number) => influence(skin(new Vector3(0, y)), 5);
  expect(weight(-0.05)).toBe(0);
  expect(weight(0)).toBeCloseTo(0.5);
  expect(weight(0.05)).toBe(1);
  expect(weight(0.000001) - weight(-0.000001)).toBeLessThan(0.001);
  expect(weight(0.025)).toBeCloseTo(1 - weight(-0.025));
});

test('a vertex projecting onto a bent joint cannot extrapolate past that joint', () => {
  const skin = chain([new Vector3(-1, 0), new Vector3(), new Vector3(0, 1)], [3, 5], 0.05);
  expect(influence(skin(new Vector3(0.1, -0.1)), 5)).toBeCloseTo(0.5);
});
