import { outpost } from './reviewsCombat';

const check =
  'You cannot die and nobody disturbs you. Zoom in, turn on the spot, strike or shoot, and watch the parts that hang on nothing. Zoom out: is it strange and threatening, and never funny? Then press I and look at the same weapon in the bag. With Reduced motion the parts stand still.';

const jump = { ...outpost, issue: 'impossible-arsenal', level: 12, look: 'corroded_noir', check } as const;

/** Weapons of the two highest tiers that no machine could be. `model`: which one lies in the hand. Part of `reviews`. */
export const uncannyReviews = [
  { ...jump, id: 'arsenal-uncanny-rifle', weapon: 'rifle', model: 'rifle_tripwire' },
  { ...jump, id: 'arsenal-uncanny-hammer', weapon: 'halberd', model: 'halberd_quarry' },
] as const;
