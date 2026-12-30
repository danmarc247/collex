import { outpost } from './reviewsCombat';

/** Towers around a Zone and bars of light to its gate (change monolith-scale). Part of `reviews`. */
export const towerReviews = [
  {
    ...outpost,
    id: 'noir-gate',
    issue: 'monolith-scale 2.1',
    level: 8,
    look: 'corroded_noir',
    check:
      'You stand before the gate of Corroded Noir. White bars stand in pairs on both sides of the way and lead to it; behind it rises one mass far larger than any boss, with a crack of light. Judge whether you know at once where to go, whether wet ground repeats the bars, and whether they could be mistaken for an attack warning.',
  },
  {
    ...outpost,
    id: 'noir-towers',
    issue: 'monolith-scale 1.1',
    level: 8,
    look: 'corroded_noir',
    check:
      'You stand at the rim of Corroded Noir. Walk along the wall, turn the camera once round and zoom out. Towers of stacked decks, torn strokes and slabs rise out of the black. Judge whether you feel small, whether black stays black, and whether a tower ever hides the ground, you or an enemy.',
  },
] as const;
