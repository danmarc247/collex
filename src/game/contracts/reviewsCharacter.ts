import { outpost } from './reviewsCombat';

/** Talk, relics, skills and health. Part of `reviews`. */
export const characterReviews = [
  { ...outpost, id: 'talk', issue: '#16', check: 'Press B for Kroll. Check pages, replies and Skip.' },
  {
    ...outpost,
    id: 'action-gear',
    issue: 'Collex-t2cr',
    scene: 'tenement',
    level: 25,
    check:
      'Inspect the fifteen builds and seven Sector V trophies in the bag. Try 1–4, then swap gear and check the skill bar.',
  },
  {
    ...outpost,
    id: 'sector-relics',
    issue: 'Collex-7nnw',
    scene: 'tenement',
    level: 24,
    check:
      'You wear five of the nine relics of Sectors II to IV; the other four are in the bag. Read each text, then fight: dodge through an attack, run 8 m and hit, pause and hit, use a stim, and try the shotgun at a wall and the rifle for the ice columns. Judge whether each one changes how you fight and shows its own floor mark.',
  },
  {
    ...outpost,
    id: 'skill',
    issue: 'Collex-yvd4',
    weapon: 'baton',
    check: 'Hover over ARC on the dock and compare its granting item with the equipped baton.',
  },
  {
    ...outpost,
    id: 'health',
    issue: 'Collex-g4g8',
    check: 'Check the striped low-health bar, then press Q to heal and compare the normal display.',
  },
  {
    ...outpost,
    id: 'walk',
    issue: '#20',
    check: 'Hold W or an arrow key to walk at 2 m/s and check foot contact.',
  },
] as const;
