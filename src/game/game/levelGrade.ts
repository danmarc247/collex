import { createGradeFade, lerpGrade, NEUTRAL_GRADE } from '../../engine/grade';
import type { PostControls } from '../../engine/look';
import { resolveTileset } from '../../shared/tilesets';
import type { Level } from '../../sim/level';
import { type Review, resolveReview } from '../contracts/reviews';
import { GRADES } from '../view/level/grades';

export const REGULAR_PLAY_GRADE_STRENGTH = 0.65;

/** Regular play enables restrained per-tileset grading unless `?grade=0`. Reviews opt in via `graded`, and `?test=1` stays opt-in (`?grade=1` or `?tileset=`) so golden screenshots stay untouched. */
export function gradePreview(testMode: boolean, search: string, review?: Review) {
  const params = new URLSearchParams(search);
  if (params.get('grade') === '0') return false;
  if (review) return 'graded' in review;
  if (!testMode) return true;
  return params.get('grade') === '1' || params.has('tileset');
}

export function createLevelGrade(
  controls: PostControls,
  testMode: boolean,
  review: Review | undefined = resolveReview(globalThis.location?.search ?? ''),
) {
  const fade = createGradeFade();
  const fullStrength = testMode || Boolean(review && 'graded' in review);
  let previous: Level | undefined;
  let target = NEUTRAL_GRADE;
  return (level: Level, tick: number, overlay: boolean) => {
    if (level !== previous) {
      previous = level;
      if (level.theme === 'reference') {
        target = NEUTRAL_GRADE;
      } else {
        const grade = GRADES[resolveTileset(level).id];
        target = fullStrength ? grade : lerpGrade(NEUTRAL_GRADE, grade, REGULAR_PLAY_GRADE_STRENGTH);
      }
      fade.target(target, tick, testMode || target === NEUTRAL_GRADE);
    }
    controls.gradeTarget = overlay ? NEUTRAL_GRADE : fade.at(tick);
    controls.gradeBlend = overlay ? 1 : fade.blend(tick);
  };
}
