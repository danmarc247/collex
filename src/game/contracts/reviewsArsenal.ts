import { outpost } from './reviewsCombat';

const check =
  'You cannot die and nobody disturbs you. Zoom in and turn on the spot, then strike and shoot: hands on the grips, shots from the muzzle. Zoom out: you must know the weapon by its outline alone. Judge curved shells, open works between them, worn edges and dirt. Then press I and compare the picture in the bag.';

const jump = { ...outpost, issue: 'asset-renewal', level: 12, look: 'corroded_noir', check } as const;

/** The five weapons in the hand, one jump each. Support machines: `support-roles`. Part of `reviews`. */
export const arsenalReviews = [
  { ...jump, id: 'arsenal-rifle', weapon: 'rifle' },
  { ...jump, id: 'arsenal-shotgun', weapon: 'shotgun' },
  { ...jump, id: 'arsenal-hammer', weapon: 'halberd' },
  { ...jump, id: 'arsenal-baton', weapon: 'baton' },
  { ...jump, id: 'arsenal-lamp', weapon: 'proptool' },
  {
    ...outpost,
    id: 'arsenal-carried',
    issue: 'asset-renewal',
    check:
      'You cannot die. A frame with bent bars, a cutter, a ram and a gas flask stand around you. Judge each outline and its one lit seam: it must be dimmer than the warnings on the floor.',
  },
  {
    ...outpost,
    id: 'arsenal-floor',
    issue: 'asset-renewal',
    check:
      'Money, an ampoule, tape, a black bar and gear cases of all tiers lie beside you. Know each by its outline alone. Only the seam of a case has the colour of its tier.',
  },
] as const;
