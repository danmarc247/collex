import { outpost } from './reviewsCombat';

const check =
  'You stand in a narrow place, and four Proxy Frames attack. You cannot die. The wall between you and the camera drops to a low edge with a thin line, only close to you. Judge whether you see the floor, the attackers and their marks. Run along the wall, turn back and turn the camera: the wall sinks and rises calmly. Farther away it stays up, and what it covers shows as an outline. Turn on Reduced motion: the change is much shorter.';

/** The near wall drops to a low edge close to the player (change low-walls-near-player). Part of `reviews`. */
export const lowWallReviews = [
  { ...outpost, id: 'low-walls', issue: 'Collex-p7dj', level: 5, look: 'subdeck_media', check },
  { ...outpost, id: 'low-walls-noir', issue: 'Collex-p7dj', level: 5, look: 'corroded_noir', check },
  { ...outpost, id: 'low-walls-white', issue: 'Collex-p7dj', level: 20, look: 'white_void', check },
] as const;
