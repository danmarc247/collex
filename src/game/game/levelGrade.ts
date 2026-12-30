import { createGradeFade, NEUTRAL_GRADE } from '../../engine/grade';
import type { PostControls } from '../../engine/look';
import { resolveTileset } from '../../shared/tilesets';
import type { Level } from '../../sim/level';
import type { Review } from '../contracts/reviews';
import { GRADES } from '../view/level/grades';

/**
 * The game is played without a colour filter: colour comes from material and light (owner, 30 December 2026).
 * The grades stay for comparison: reviews with `graded`, `?grade=1`, and `?tileset=` in test mode.
 */
export function gradePreview(testMode: boolean, search: string, review?: Review) {
  const params = new URLSearchParams(search);
  if (params.get('grade') === '0') return false;
  if (review) return 'graded' in review;
  return params.get('grade') === '1' || (testMode && params.has('tileset'));
}

export function createLevelGrade(controls: PostControls, testMode: boolean) {
  const fade = createGradeFade();
  let previous: Level | undefined;
  let target = NEUTRAL_GRADE;
  return (level: Level, tick: number, overlay: boolean) => {
    if (level !== previous) {
      previous = level;
      target = level.theme === 'reference' ? NEUTRAL_GRADE : GRADES[resolveTileset(level).id];
      fade.target(target, tick, testMode || target === NEUTRAL_GRADE);
    }
    controls.gradeTarget = overlay ? NEUTRAL_GRADE : fade.at(tick);
    controls.gradeBlend = overlay ? 1 : fade.blend(tick);
  };
}
