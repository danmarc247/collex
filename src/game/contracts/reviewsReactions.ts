import { outpost } from './reviewsCombat';

/** Review jump for enemy hit reactions, deaths, entrances, and secondary motion (task 1.11). */
export const reactionReviews = [
  {
    ...outpost,
    id: 'enemy-reactions',
    issue: 'art-direction-overhaul',
    level: 8,
    weapon: 'halberd',
    look: 'corroded_noir',
    check:
      'You cannot die. One enemy of each role stands around you and your bag (I) holds blade, blunt, shotgun and rifle weapons. Use the controls on the review bar below (or fight directly) to trigger light hits, heavy hits, four-hit flurries, blade/blunt/shock deaths, fresh spawn entrances and pack wakes. Judge directional snap and settle, enforcer plate jolt, death variety and hard stops, drone leg-by-leg crashes, entrances without delay, and hanging strips, spines and claws trailing movement. Toggle Reduced motion in Settings to compare.',
  },
] as const;
