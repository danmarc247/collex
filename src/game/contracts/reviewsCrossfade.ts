import { outpost } from './reviewsCombat';

export const crossfadeReviews = [
  {
    ...outpost,
    id: 'detail-crossfade',
    issue: 'r188-rendering',
    scene: 'tenement',
    level: 12,
    look: 'corroded_noir',
    check:
      'Walk east down the long hall, then back. A crate, one enemy and the landmark cross their detail bands at different distances. Judge the steady patterns, the shadows and the change back.',
  },
] as const;
