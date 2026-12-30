import { outpost } from './reviewsCombat';

const check =
  'You cannot die and nobody disturbs you. Zoom in and turn on the spot, then strike and shoot: hands on the grips, shots from the muzzle. Zoom out: you must know the weapon by its outline alone. Judge curved shells, open works between them, worn edges and dirt. Then press I and compare the picture in the bag.';

const jump = { ...outpost, issue: 'asset-renewal', level: 12, look: 'corroded_noir', check } as const;

/** The five weapons in the hand, one jump each. Drops: `loot-filter`, support machines: `support-roles`. Part of `reviews`. */
export const arsenalReviews = [
  { ...jump, id: 'arsenal-rifle', weapon: 'rifle' },
  { ...jump, id: 'arsenal-shotgun', weapon: 'shotgun' },
  { ...jump, id: 'arsenal-hammer', weapon: 'halberd' },
  { ...jump, id: 'arsenal-baton', weapon: 'baton' },
  { ...jump, id: 'arsenal-lamp', weapon: 'proptool' },
] as const;
