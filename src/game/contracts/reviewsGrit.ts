import { outpost } from './reviewsCombat';

/** Detail and grit on floors and walls (change grit-and-line). Part of `reviews`. */
export const gritReviews = [
  {
    ...outpost,
    id: 'floor-litter',
    issue: 'Collex-pmil.2',
    level: 8,
    look: 'corroded_noir',
    check:
      'You stand beside a swept heap in a corner; the enemies are gone. Look at the floor: cable ends, broken tile and crushed cups lie in the corner, along the foot of the walls and behind machines, and hardly any where you walk. Judge whether the place looks used and not untidy at random, whether every part lies on the floor, and whether you would ever take one for a drop. Debug → travel shows the other Zones, each with parts of its own. The lowest two quality levels show none.',
  },
] as const;
