import { outpost } from './reviewsCombat';

/** The people at the stations of the Outposts. Part of `reviews`. */
export const operatorReviews = [
  {
    ...outpost,
    id: 'operators-at-work',
    issue: 'Collex-qrk.2',
    check:
      'You stand in view of the supply post of Outpost-04. Its operator compares two pads, rests and goes on. Walk closer: the work stops and the operator turns to you. Visit the optics bench (a probe in and out) and the records desk (taps on a tablet). With Reduced motion on, only the heads turn.',
  },
  {
    ...outpost,
    id: 'operators-at-work-iv',
    issue: 'Collex-qrk',
    depth: 3,
    check:
      'The staff of Outposts II to V now works beside the stations. Watch the shop, the bench and the records desk, then walk closer: they stop and turn to you. Judge the places and the movements.',
  },
] as const;
