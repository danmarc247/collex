import { outpost } from './reviewsCombat';

/** How K-04 and the common enemies move (change hero-motion). Part of `reviews`. */
export const motionReviews = [
  {
    ...outpost,
    id: 'motion-hero',
    issue: 'hero-motion',
    level: 5,
    look: 'corroded_noir',
    check:
      'You are alone with the hammer. Stand still for a moment, then run, turn round on the spot, stop, dash and strike three times in a row. Judge the weight: the body leans into the start and sits back in the stop, the hammer arrives after the chest, the feet stay where they stand, both hands stay on the shaft. Attack and dash answer at once. Then look at the antennas, the hoses and the coat. Turn on Reduced motion: the poses stay, nothing trails or breathes.',
  },
  {
    ...outpost,
    id: 'motion-fight',
    issue: 'hero-motion',
    level: 5,
    look: 'corroded_noir',
    check:
      'Six Proxy Frames attack. You cannot die. Judge their walk, the step into the blow, the light hits, the hard hits and the deaths, and that no two of them move alike. Strike with the hammer: the blow lands when it reaches them. Dash through them.',
  },
  {
    ...outpost,
    id: 'motion-duel',
    issue: 'hero-motion',
    level: 5,
    look: 'corroded_noir',
    check:
      'One Proxy Frame comes at you in the open. You cannot die; it falls to the third blow. Judge its walk: hips and shoulders turn against each other and it sags on each step. Strike three times: it folds at the knees first, kneels, and only then its upper body drops. Run round with the hammer: its head stays clear of your body from every side.',
  },
] as const;
