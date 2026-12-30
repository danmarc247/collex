import { outpost } from './reviewsCombat';

const check =
  'You cannot die and nobody disturbs you. Zoom in, turn on the spot, strike or shoot, and watch the parts that hang on nothing. Zoom out: is it strange and threatening, and never funny? Then press I and look at the same weapon in the bag. With Reduced motion the parts stand still.';

const floor =
  'Four weapons lie around you. Each shows its own model and not a box, turns around its own middle, and can be picked up. In the hand it is the same one.';

const armour =
  'You wear the hollow back of someone larger. Run, dodge, strike and turn: the plates hang a hand off the body, come a little late and never cut into it. Look from the front: helmet and visor stay clear. Zoom out: is it strange and never funny, and do you find yourself at once? Take one piece off in the bag: only its plates go. With Reduced motion they hang still.';

const before = 'The ordinary armour of the slots, to compare with the hollow one in the jump before it.';

const jump = { ...outpost, issue: 'impossible-arsenal', level: 12, look: 'corroded_noir', check } as const;

/** Weapons of the two highest tiers that no machine could be. `model`: which one lies in the hand. Part of `reviews`. */
export const uncannyReviews = [
  { ...jump, id: 'uncanny-armour', weapon: 'baton', wears: 6, check: armour },
  { ...jump, id: 'uncanny-armour-before', weapon: 'baton', wears: 4, check: before },
  { ...jump, id: 'arsenal-uncanny-rifle', weapon: 'rifle', model: 'rifle_tripwire' },
  { ...jump, id: 'arsenal-uncanny-spine', weapon: 'rifle', model: 'rifle_arch' },
  { ...jump, id: 'arsenal-uncanny-hole', weapon: 'shotgun', model: 'shotgun_absence' },
  { ...jump, id: 'arsenal-uncanny-hammer', weapon: 'halberd', model: 'halberd_quarry' },
  { ...jump, id: 'arsenal-uncanny-burst', weapon: 'halberd', model: 'halberd_undertow' },
  { ...jump, id: 'arsenal-uncanny-shadow', weapon: 'baton', model: 'baton_shadow' },
  { ...jump, id: 'arsenal-uncanny-horns', weapon: 'proptool', model: 'lamp_inward' },
  { ...jump, id: 'arsenal-uncanny-light', weapon: 'proptool', model: 'lamp_bent_light' },
  { ...jump, id: 'arsenal-uncanny-cage', weapon: 'baton', model: 'baton_cage' },
  { ...jump, id: 'arsenal-uncanny-jaws', weapon: 'shotgun', model: 'shotgun_gape' },
  { ...jump, id: 'arsenal-uncanny-slab', weapon: 'rifle', model: 'rifle_slab' },
  { ...jump, id: 'arsenal-uncanny-floor', weapon: 'halberd', model: 'halberd_quarry', check: floor },
] as const;
