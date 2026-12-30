import { outpost } from './reviewsCombat';

const floor = { ...outpost, issue: '#21', level: 24, weapon: 'rifle' } as const;

/** The floor hazard of each Zone. Part of `reviews`. */
export const hazardReviews = [
  {
    ...floor,
    id: 'white_void',
    hazard: 'white_void',
    check: 'In White Void, leave the spokes before the glare spreads.',
  },
  {
    ...floor,
    id: 'schematic_vellum',
    hazard: 'schematic_vellum',
    check: 'In Schematic Vellum, step onto a blank square before the grid rises.',
  },
  {
    ...floor,
    id: 'frost_monolith',
    hazard: 'frost_monolith',
    check: 'In Frost Monolith, leave the frost before it builds chill.',
  },
  {
    ...floor,
    id: 'splintered_web',
    hazard: 'splintered_web',
    check: 'In Splintered Web, step off the plate before the floor breaks.',
  },
  {
    ...floor,
    id: 'astrolabe_abyss',
    hazard: 'astrolabe_abyss',
    check: 'In Astrolabe Abyss, dodge through the amber ring after the blue arrows.',
  },
  {
    ...floor,
    id: 'synaptic_cortex',
    hazard: 'synaptic_cortex',
    check: 'In Synaptic Cortex, watch for three pulses and clear the circle.',
  },
] as const;
