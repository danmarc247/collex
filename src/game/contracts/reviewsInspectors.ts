import { outpost } from './reviewsCombat';

const inspector = { ...outpost, issue: 'rogue-inspectors', level: 27, weapon: 'rifle' } as const;

/** The rogue inspectors, one jump per technique. Part of `reviews`. */
export const inspectorReviews = [
  {
    ...inspector,
    id: 'inspector-volley',
    look: 'corroded_noir',
    check:
      'You cannot die. The card at the top right says who waits and on which side, with two stamps as its sound; follow its arrow or the orange star on the map. The inspector carries a camera on a pole and fires three bolts at where you are heading. Judge whether you find them in a crowd and whether there is time to change direction.',
  },
  {
    ...inspector,
    id: 'inspector-barrage',
    look: 'white_void',
    seed: 2,
    check:
      'You cannot die. The inspector of this white floor draws a ring of lanes, then fires along them. Judge whether the lanes and the double ring read well on white and whether you find the gap in time. The card counts the seconds of the challenge. Repeat with the sound off, Reduced motion and Reduce flashing.',
  },
  {
    ...inspector,
    id: 'inspector-leap',
    look: 'cyanotype_vault',
    check:
      'You cannot die. The inspector leaps onto a marked spot. Step off it and judge whether the mark comes early enough. Take a stim once: the card says that the challenge is missed and the fight goes on. Then judge whether you would want to meet them on every second replay.',
  },
] as const;
