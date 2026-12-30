/** What HUD and view may read of a running trial. */

import type { TrialMark } from '../../../world/provingTrials';
import type { Sim } from '../../../world/sim';
import { getActiveMarks } from './marks';

export { ringOf as activeTrialOrder } from './rooms';

/** The marks on the floor of the bay, in world positions. */
export function activeMarks({ provingBay: bay }: Pick<Sim, 'provingBay'>): TrialMark[] {
  return bay?.trial ? getActiveMarks(bay.trial, bay.center) : [];
}
