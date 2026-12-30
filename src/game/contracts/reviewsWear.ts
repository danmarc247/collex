import { outpost } from './reviewsCombat';

/** Use and age of floors and walls. Part of `reviews`. */
export const wearReviews = [
  {
    ...outpost,
    id: 'surface-wear',
    issue: 'Collex-pmil.4',
    level: 5,
    look: 'corroded_noir',
    check:
      'Zoom in as far as it goes and walk from the gate to a wall: the floor stays sharp, no patch comes back, joints are chipped, rust sits in some of them, and dirt lies along the walls. Then look at the run marks on the walls. Put &tileset=subdeck_media, sodium_lightbox or white_void behind the address to compare: each Zone is worn in its own way, and the white ones have pencil lines and grey scuffs, no rust. Check that attack marks and paint still stand out.',
  },
] as const;
