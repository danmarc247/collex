import { outpost } from './reviewsCombat';
import { comboReviews } from './reviewsCombos';
import { inspectorReviews } from './reviewsInspectors';
import { itemReviews } from './reviewsItems';
import { menuReviews } from './reviewsMenus';
import { partnerReviews } from './reviewsPartners';
import { relicReviews } from './reviewsRelics';
import { repairReviews } from './reviewsRepairs';
import { replayReviews } from './reviewsReplays';
import { tacticalReviews } from './reviewsTactical';
import { trialReviews } from './reviewsTrials';

/** The people at the stations of the Outposts. Part of `reviews`. */
export const operatorReviews = [
  {
    ...outpost,
    id: 'operators-at-work',
    issue: 'Collex-qrk.2',
    check:
      'You stand in view of the supply post of Outpost-04. Its operator compares two pads, rests and goes on. Walk closer: the work stops and the operator turns to you. Wait for an idle line below the name, then step away and check it disappears. Visit the optics bench (a probe in and out) and the records desk (taps on a tablet). With Reduced motion on, only the heads turn.',
  },
  {
    ...outpost,
    id: 'operators-at-work-iv',
    issue: 'Collex-qrk',
    depth: 3,
    check:
      'Outposts II to V use the stations and operators of Outpost-04 in the colours of their Sector; here the white Outpost IV. Judge whether the dark models read well. Click a person: the hero walks over and the station opens.',
  },
  {
    ...outpost,
    id: 'contact-light',
    issue: 'Collex-1emk',
    check:
      'A new character arrives. A warm spotlight stands behind Vesper Kroll, with a ring of light round the feet. Walk round and check that the person is never covered by the light. Talk to Kroll: the light goes out, then comes up on Pell, then on the gate. With Reduced motion on, it stands still.',
  },
  ...trialReviews,
  ...replayReviews,
  ...inspectorReviews,
  ...comboReviews,
  ...tacticalReviews,
  ...partnerReviews,
  ...repairReviews,
  ...itemReviews,
  ...menuReviews,
  ...relicReviews,
] as const;
