import { outpost } from './reviewsCombat';

/** The drawn line and the polished finish on figures, weapons and landmarks. Part of `reviews`. */
export const inkReviews = [
  {
    ...outpost,
    id: 'ink-line',
    issue: 'Collex-pmil.6',
    level: 12,
    look: 'corroded_noir',
    check:
      'You cannot die. You stand beside the landmark of the Zone, with an enforcer, a heretic and the boss around you. Judge the thin dark contour: it should hold every body, weapon and machine against the floor, thicker below than above, and never look like a cartoon. Look at the side turned away from the light: short hatched strokes, still when you walk and gone when you zoom out. Polished metal should catch the lamps next to matt cloth and paint. Strike an enemy: the flash must stay clear. The lowest two quality levels draw no contour, only a darker edge.',
  },
] as const;
