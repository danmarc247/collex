import type { Tier } from '../../../items';
import type { StandingTier } from '../ids';

/** Tier of a Lens or Cue made at Outpost III. */
export const synthesizedGemTier = (standing: StandingTier): Tier => (standing >= 3 ? 4 : 3);
