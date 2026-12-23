import { createGradeFade, NEUTRAL_GRADE } from '../../engine/grade';
import type { PostControls } from '../../engine/look';
import type { Level } from '../../sim/level';
import type { Review } from '../contracts/reviews';
import { GRADES } from '../view/level/grades';
import { resolveTileset } from '../view/level/tilesets';

/** Test previews use the normal tileset override, reviews ask for it. Ordinary play keeps its approved look. */
export function gradePreview(testMode: boolean, search: string, review?: Review) {
  if (review) return 'graded' in review;
  const params = new URLSearchParams(search);
  return testMode && (params.get('grade') === '1' || (params.has('tileset') && params.get('grade') !== '0'));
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
