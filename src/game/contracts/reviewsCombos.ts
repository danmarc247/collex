import { outpost } from './reviewsCombat';

/** The first combination and the arc of a melee finisher. Part of `reviews`. */
export const comboReviews = [
  {
    ...outpost,
    id: 'first-combo',
    issue: 'Collex-n58p.1',
    scene: 'tenement',
    level: 3,
    check:
      'A prompt at the top names two skills and their keys. Cast Slurry Trench on the group, wait a second until they turn green, then Blood Orbit: they burst as Volatile Slag and the prompt goes. Judge whether the prompt is short and clear enough, whether you see why the burst happened, and whether the wait feels right. Jump again and close the prompt with its button, or with the pause menu.',
  },
  {
    ...outpost,
    id: 'shock-arc',
    issue: 'Collex-n58p.2',
    scene: 'tenement',
    level: 8,
    weapon: 'baton',
    check:
      'Every enemy is shocked. Hold the attack: the third strike of each chain sends one blue spark to the nearest neighbour, with a dry snap. Judge whether you can tell where it came from and went. With Reduced motion or Reduce flashing on, it is one still line that fades.',
  },
] as const;
