/** openspec: art-direction-overhaul, minor-figure-look. A skinned body keeps its cheap version for the distance. */
import { expect, test, vi } from 'vitest';
import { createReviewFigure } from '../../src/game/view/actorReview/figure';
import { REVIEW_MODELS } from '../../src/game/view/actorReview/registry';
import { TEXTURED_KITS } from '../../src/game/view/actors/kits/table';

const MODELS = REVIEW_MODELS.filter((m) => TEXTURED_KITS.has(m.id));

test('every skinned body is on the review list', () => {
  expect(MODELS.map((m) => m.id).sort()).toEqual([...TEXTURED_KITS].sort());
});

test.each(MODELS.map((m) => [m.id, m] as const))('%s loads both versions', async (_, model) => {
  const errors = vi.spyOn(console, 'error');
  try {
    const figure = await createReviewFigure(model);
    figure.dispose();
    expect(errors.mock.calls).toEqual([]);
  } finally {
    errors.mockRestore();
  }
});
