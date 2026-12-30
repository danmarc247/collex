/** The four relics that trade one thing for another. Spec: signature-tradeoffs. */
import type { SimInternal } from '../../internal';
import { borrowedSkinStep, noteWorn } from './borrowedSkin';
import { faultMemoryStep } from './faultMemory';
import { negativeSpaceStep } from './negativeSpace';

/** After the player moved, attacked and cast, and before the other relics add events of their own. */
export function tradeoffsAfterPlayer(sim: SimInternal): void {
  negativeSpaceStep(sim);
  borrowedSkinStep(sim);
}

/** After all movement and damage of the step. */
export function tradeoffsAtStepEnd(sim: SimInternal): void {
  faultMemoryStep(sim);
  noteWorn(sim);
}
