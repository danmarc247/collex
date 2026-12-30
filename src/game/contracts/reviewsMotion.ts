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
  {
    ...outpost,
    id: 'motion-boss',
    issue: 'hero-motion',
    level: 8,
    look: 'corroded_noir',
    check:
      'One main boss, the Ochre Sovereign, alone with you in the open. You cannot die. Stand still, then walk round it, then run away and back. Judge its weight: the feet stay where they stand and it steps when it turns, the pelvis goes first, it winds up long over the rear foot, the blow stops dead and it rises slowly. While it waits, its heavy right arm sags and is heaved up again. The other main bosses have habits of their own: look at them in their Zones.',
  },
  {
    ...outpost,
    id: 'motion-baton',
    issue: 'hero-motion',
    level: 5,
    look: 'corroded_noir',
    weapon: 'baton',
    check:
      'You are alone with the baton. Stand, run, stop, strike three times. Judge the pose: the left hand guards, the blows run from the right to the left, the third one has the whole body behind it.',
  },
  {
    ...outpost,
    id: 'motion-shotgun',
    issue: 'hero-motion',
    level: 5,
    look: 'corroded_noir',
    weapon: 'shotgun',
    check:
      'You are alone with the shotgun. Stand, run, stop, fire. Judge the hands: both hold the gun. It is braced at the hip, the shot throws the muzzle up and the action is worked on the way down. Listen: every foot that lands gives one step.',
  },
  {
    ...outpost,
    id: 'motion-rifle',
    issue: 'hero-motion',
    level: 5,
    look: 'corroded_noir',
    weapon: 'rifle',
    check:
      'You are alone with the rifle. Stand, run, stop, fire. Judge the hands and the head: the gun comes up to the shoulder, the sight stands before the visor, the shot shoves it back and it comes down on the target again.',
  },
] as const;
