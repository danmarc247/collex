/** openspec: enemy-mesh-quality, "Measured sliding". */
import { expect, test } from 'vitest';
import { type FootSample, footSlide, slideLimit } from '../../../src/game/view/actorReview/footSlide';

const DT = 1 / 120;
/** A foot that is down for half of each second and moves back with `back` metres a second meanwhile. */
const steps = (back: number): FootSample[] =>
  Array.from({ length: 360 }, (_, i) => {
    const t = (i * DT + 0.25) % 1;
    return t < 0.5 ? { y: 0, z: -back * t } : { y: 0.2, z: back * (t - 1) };
  });

test('a foot that moves back as fast as the figure moves ahead stays in place', () => {
  expect(footSlide(steps(2), 2, DT, 1.7)).toBeCloseTo(0, 5);
});

test('a foot that is too slow slides by the difference', () => {
  expect(footSlide(steps(1.8), 2, DT, 1.7)).toBeCloseTo(0.1, 2);
});

test('a foot that never touches down gives no number', () => {
  expect(
    footSlide(
      [
        { y: 0, z: 0 },
        { y: 0, z: 0 },
      ],
      2,
      DT,
      1.7,
    ),
  ).toBeNaN();
});

test('the limit is 5 cm for a figure of the height of the hero and grows with it', () => {
  expect(slideLimit(1.7)).toBeCloseTo(0.05);
  expect(slideLimit(3.4)).toBeCloseTo(0.1);
});
