/** Checks one figure in the browser: its file, its clips and its feet. */
import { type FileFacts, loadFacts } from './facts';
import { createReviewFigure } from './figure';
import type { ReviewModel } from './registry';
import { failuresOf } from './verdict';

export interface ModelCheck {
  readonly facts: FileFacts;
  /** Metres; null for figures without feet. */
  readonly slide: number | null;
  readonly fails: readonly string[];
}

export async function checkModel(model: ReviewModel): Promise<ModelCheck> {
  const [facts, figure] = await Promise.all([loadFacts(model.file), createReviewFigure(model)]);
  try {
    const slide = figure.slide();
    return { facts, slide, fails: failuresOf(model, facts, figure.missing, slide) };
  } finally {
    figure.dispose();
  }
}
