import { outpost } from './reviewsCombat';

/** Light and shade of the r188 renderer (change r188-rendering). Part of `reviews`. */
export const lightReviews = [
  {
    ...outpost,
    id: 'neon-on-bodies',
    issue: 'r188-rendering 2.3',
    level: 8,
    look: 'corroded_noir',
    check:
      'Walk along the lamps and signs and watch the dark side of your figure and of the crates: they lean towards the neon beside them, and to no other colour. Floor and walls stay as they were. Put &tileset=ferrofluid_forge or synaptic_cortex behind the address for other hues, &quality=low to see it without.',
  },
  {
    ...outpost,
    id: 'contact-shade',
    issue: 'r188-rendering 2.2',
    level: 8,
    look: 'white_void',
    check:
      'Look at the foot of the walls, the creases between the slabs, the feet of lamps and machines: a soft neutral grey ties them to the floor, and the white around stays white. Lamps, signs and floor marks are as bright as before. Compare with &quality=mid, which has no contact shade.',
  },
] as const;
