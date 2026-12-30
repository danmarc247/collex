import { outpost } from './reviewsCombat';

/** The player's own figure, close up and in play. Part of `reviews`. */
export const heroReviews = [
  {
    ...outpost,
    id: 'hero-portrait',
    issue: 'hero-fidelity',
    level: 12,
    profile: 'vanguard_breacher',
    check:
      'Press I. Turn K-04 with the mouse. Judge the round white helmet, the black visor with its cyan ring, the crimson shoulder, the worn plates and the coat. Then take off armour piece by piece and swap the weapon: only that part may change.',
  },
  {
    ...outpost,
    id: 'hero-play',
    issue: 'hero-fidelity',
    level: 12,
    look: 'corroded_noir',
    check:
      'You cannot die. Zoom in, then run, strike and dodge. No plate may cut into the next, the coat must stay outside the legs and the feet on the floor. Zoom out: K-04 must stand out from the dark floor at once.',
  },
  {
    ...outpost,
    id: 'hero-play-white',
    issue: 'hero-fidelity',
    level: 20,
    look: 'white_void',
    check:
      'You cannot die. The same figure on the white floor. Zoom out: helmet and greaves must not melt into the floor.',
  },
] as const;
