import type { SceneId } from '../actions';
import { hubDefForDepth } from './hubs';
import { PLACE_NAMES } from './tuning';

/**
 * Display name of the place a run is in. A hub carries the label of its installment
 * (its depth), the Stacks carry their floor, every other scene its fixed name.
 */
export function placeName(scene: SceneId, depth: number): string {
  if (scene === 'hub') return hubDefForDepth(depth).label;
  if (scene === 'stacks') return `${PLACE_NAMES.stacks} // FLOOR ${depth}`;
  return PLACE_NAMES[scene];
}
