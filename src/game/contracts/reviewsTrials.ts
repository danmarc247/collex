import { outpost } from './reviewsCombat';

/** The chassis trials in the Proving Bay of Outpost-04. Part of `reviews`. */
export const trialReviews = [
  {
    ...outpost,
    id: 'trial-breacher',
    issue: 'Collex-1chv.3',
    profile: 'vanguard_breacher',
    check:
      'You stand in the start ring. Watch the pale mark once, then dodge with Space just before the red one strikes. Let it hit you twice: the same room starts again with full health. Judge whether each strike is announced long enough and whether a failed dodge feels like your own mistake.',
  },
  {
    ...outpost,
    id: 'trial-technician',
    issue: 'Collex-1chv.3',
    profile: 'arc_technician',
    weapon: 'baton',
    check:
      'Crossed bars at the target ask for a skill, one bar asks for the weapon. Follow the order through three rooms. Judge whether you can read the order without the card at the top right, and whether the time for the weapon hit is fair.',
  },
  {
    ...outpost,
    id: 'trial-marksman',
    issue: 'Collex-1chv.3',
    profile: 'optic_marksman',
    weapon: 'rifle',
    check:
      'Stand still in the blue ring until it is full, and choose the ring that is not about to be hit. Then turn on Reduced motion and Reduce flashing and mute the sound: the marks fill in thirds, the stripes stand still and the card counts 3, 2, 1. Judge whether that is enough to play by.',
  },
] as const;
