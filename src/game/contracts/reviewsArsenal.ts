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
    ...jump,
    id: 'arsenal-support',
    weapon: 'rifle',
    check:
      'The four support machines stand still in a row: shield plate, gun, antenna, stack of cracked slats. Zoom out: you must know each by its outline alone. How they act: `support-roles`.',
  },
  {
    ...jump,
    id: 'gear-rare',
    weapon: 'rifle',
    wears: 4,
    check:
      'K-04 wears head, chest, gloves and boots of the epic tier. Compare with `gear-common`: every slot changes the outline once, the visor stays free, nothing is bulky. Run past a lamp: one or two parts catch its light.',
  },
  {
    ...jump,
    id: 'gear-common',
    weapon: 'rifle',
    wears: 1,
    check: 'The same slots with common pieces. Each must look plainer than in `gear-rare`.',
  },
  {
    ...outpost,
    id: 'arsenal-floor',
    issue: 'asset-renewal',
    check:
      'Money, an ampoule, tape, a black bar and gear cases of all tiers lie beside you. Know each by its outline alone. Only the seam of a case has the colour of its tier.',
  },
  {
    ...outpost,
    id: 'hanging-slices',
    issue: 'asset-renewal',
    check:
      'Beside the large light wall a pale shell hangs from the ceiling, its middle torn into shifted slices like a slipped recording. Judge whether it is uncanny without a face and whether its broken slit stays dimmer than warnings.',
  },
  {
    ...outpost,
    id: 'hanging-shards',
    issue: 'asset-renewal',
    depth: 1,
    check:
      'Beside the large light wall the same shell has burst open round a stack of dark slats. Judge the outline from far and near: no skull, no bone, nobody inside.',
  },
] as const;
