import { expect, test } from 'vitest';
import { drawSlagMarks } from '../../../../src/game/view/fx/ailments/slagMarks';
import { DECAL, DecalBatch, type DecalSpec } from '../../../../src/game/view/fx/decals';

function marks(remainingSteps: number, alpha = 0): DecalSpec[] {
  const batch = new DecalBatch(4, false, 'test');
  const seen: DecalSpec[] = [];
  batch.push = (d) => void seen.push({ ...d });
  drawSlagMarks([{ x: 5, z: 6, radius: 3.5, remainingSteps }], alpha, batch);
  batch.dispose();
  return seen;
}

test('the mark has the true radius and its filling is the remaining time', () => {
  const [full] = marks(180);
  const [half] = marks(90);
  for (const m of [full, half]) expect(m).toMatchObject({ x: 5, z: 6, sx: 3.5, sz: 3.5, shape: DECAL.disk });
  expect(full?.fill).toBeCloseTo(1);
  expect(half?.fill).toBeCloseTo(0.5);
});

test('it never wears the stripes of an enemy attack', () => {
  expect(marks(90)[0]?.stripes).toBe(0);
});

test('it is still seen on its last step', () => {
  expect(marks(1)[0]?.alpha).toBeGreaterThan(0.1);
});
