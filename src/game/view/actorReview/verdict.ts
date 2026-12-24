/** Everything a figure is judged by, in one list of plain failures. Empty means it passes. */
import { gaitAt, paceOf, wantedScale } from '../actors/gait';
import { budgetFailures, missingBones } from '../actors/modelBar';
import type { FileFacts } from './facts';
import { slideLimit } from './footSlide';
import type { ReviewModel } from './registry';

const SLOWEST = 0.6;
/** Highest playing speed: ordinary figures, sprinters (a double step in 0.4 s) and swarms of mites. */
const FASTEST = { normal: 1.5, sprinter: 2, mite: 6 };
const MITE_HEIGHT = 0.8;

export interface PaceFit {
  readonly clip: string;
  readonly scale: number;
  readonly fails: readonly string[];
}

/** The clip a figure chases with and how fast it plays. null for those that fly, stand or are bosses. */
export function paceFit(model: ReviewModel): PaceFit | null {
  if (!model.gait || model.speed === 0) return null;
  const pace = paceOf(model.speed, model.height);
  const gait = gaitAt(model.gait, pace);
  const scale = wantedScale(gait, pace);
  const sprints = 'kind' in model.body && model.body.kind === 'runner';
  const most = model.height < MITE_HEIGHT ? FASTEST.mite : sprints ? FASTEST.sprinter : FASTEST.normal;
  const fails: string[] = [];
  if (scale < SLOWEST) fails.push(`${gait.clip} x ${scale.toFixed(2)} < ${SLOWEST}`);
  if (scale > most) fails.push(`${gait.clip} x ${scale.toFixed(2)} > ${most}`);
  return { clip: gait.clip, scale, fails };
}

/** Whether the figure has feet that must hold the floor while it moves. */
export const walks = (model: ReviewModel) =>
  model.speed > 0 && (model.gait !== null || model.body.type === 'boss');

export function failuresOf(
  model: ReviewModel,
  facts: FileFacts,
  missingClips: readonly string[],
  slide: number | null,
): string[] {
  const fails = [...budgetFailures(model.cls, facts), ...(paceFit(model)?.fails ?? [])];
  const bones = missingBones(model.cls, facts.bones);
  if (bones.length) fails.push(`missing bones: ${bones.join(', ')}`);
  if (missingClips.length) fails.push(`missing clips: ${missingClips.join(', ')}`);
  if (walks(model)) {
    const limit = slideLimit(model.height);
    if (slide === null || Number.isNaN(slide)) fails.push('feet never touch the floor');
    else if (slide > limit)
      fails.push(`slide ${(slide * 100).toFixed(1)} cm > ${(limit * 100).toFixed(1)} cm`);
  }
  return fails;
}
