/** What a trial asks for right now. */

import type { ProvingVec2 } from '../../../world/provingModes.data';
import type { TrialState } from '../../../world/provingTrials';
import { PROVING_TRIALS, type TrialBeat, type TrialRoom } from '../../../world/provingTrials.data';

export const roomOf = (trial: TrialState): TrialRoom | undefined =>
  PROVING_TRIALS[trial.id].rooms[trial.room];

/** The room, the open beat and the ring it plays in, measured from the centre of the bay. */
export function ringOf(
  trial: TrialState,
): { room: TrialRoom; beat: TrialBeat; ring: ProvingVec2 | null } | null {
  const room = roomOf(trial);
  const beat = room?.beats[trial.beat];
  if (!room || !beat) return null;
  const inRing = beat.do === 'hold' || (beat.do === 'weapon' && beat.inRing);
  const index = beat.do === 'hold' && beat.ring !== undefined ? beat.ring : trial.round;
  return { room, beat, ring: inRing ? (room.rings?.[index] ?? null) : null };
}
