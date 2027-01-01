import { outpost } from './reviewsCombat';

const skyline = {
  ...outpost,
  issue: 'Collex-01uc.4',
  check:
    'Walk the rim and orbit the camera. The distant skyline should hold still behind you. Check that the gate, floor and character stay in view.',
} as const;

/** Towers around a Zone and bars of light to its gate (change monolith-scale). Part of `reviews`. */
export const towerReviews = [
  {
    ...outpost,
    id: 'noir-gate',
    issue: 'monolith-scale 2.1',
    level: 8,
    look: 'corroded_noir',
    check:
      'You stand before the gate of Corroded Noir. White bars stand in pairs on both sides of the way and lead to it; wet ground beside them shines. Judge whether you know at once where to go, and whether they could be mistaken for an attack warning.',
  },
  {
    ...outpost,
    id: 'noir-towers',
    issue: 'monolith-scale 1.1',
    level: 8,
    look: 'corroded_noir',
    check:
      'You stand at the rim of Corroded Noir before the great mass. Walk along the wall, turn the camera once round and zoom out. Towers of stacked decks, torn strokes and slabs rise out of the black. Judge whether you feel small, whether black stays black, and whether a tower ever hides the ground, you or an enemy.',
  },
  { ...skyline, id: 'forge-towers', level: 10, look: 'ferrofluid_forge' },
  { ...skyline, id: 'glass-towers', level: 15, look: 'triptych_monolith' },
  { ...skyline, id: 'white-towers', level: 20, look: 'white_void' },
  { ...skyline, id: 'cortex-towers', level: 26, look: 'synaptic_cortex' },
  { ...skyline, id: 'finale-towers', level: 30, look: 'wet_room_finale' },
] as const;
