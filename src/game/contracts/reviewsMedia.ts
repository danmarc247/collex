import { outpost } from './reviewsCombat';

/** Generated Zone murals and silent looping wall projections. Part of `reviews`. */
export const mediaReviews = [
  {
    ...outpost,
    id: 'generated-media',
    issue: 'generated-media',
    level: 5,
    look: 'corroded_noir',
    check:
      'You stand before the tall wall display of Corroded Noir. Zoom out and tilt the camera to inspect the graded line drawing and slow looping motion, then switch Reduced motion or Reduce flashing on: the display holds its still print immediately. Add &tileset=ferrofluid_forge, astrolabe_abyss, white_void or visit any Outpost to compare each Zone wall.',
  },
] as const;
