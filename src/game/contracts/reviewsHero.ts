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
      'Press I. Turn K-04 with the mouse. Judge the hard light from the side, the streak that runs over helmet, shoulder and knees while the figure turns, and the wear on shells, cloth and metal. Wait six seconds for the glance at the wrist. Then take off armour piece by piece and swap the weapon: only that part may change.',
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
  {
    ...outpost,
    id: 'motion-glint',
    issue: 'hero-fidelity',
    level: 8,
    look: 'corroded_noir',
    check:
      'You are alone between the light bars. Run past them and turn. Helmet, shoulder shells, forearm, knee plates and boot shafts are polished: each lamp draws one clean streak that travels over them. Cloth, webbing and hoses stay matt. Nothing polished may turn black away from the lamps.',
  },
] as const;
