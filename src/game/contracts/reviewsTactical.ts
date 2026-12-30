import { outpost } from './reviewsCombat';

/** How enemies take and announce blows, and the dodge that pays. Part of `reviews`. */
export const tacticalReviews = [
  {
    ...outpost,
    id: 'elite-windup',
    issue: 'Collex-n58p.3',
    scene: 'tenement',
    level: 12,
    check:
      'Two elites stand before you; you cannot die. Let them strike and watch the striped mark on the ground: it now warns for at least 0.65 seconds. Then fight between them. Judge whether you always see the mark under your own effects, and whether you have time to walk out of it. Repeat with Reduced motion and Reduce flashing on.',
  },
  {
    ...outpost,
    id: 'pack-flinch',
    issue: 'Collex-n58p.3',
    scene: 'tenement',
    level: 12,
    weapon: 'baton',
    check:
      'Ten Proxy Frames survive a long look; you cannot die. Hold the attack: each flinches for a moment, then stands firm for a second and strikes back. Judge whether your blows still feel heavy. Listen as well: the baton cracks, and skills 1 to 4 (burn, poison, shock, cold) each have a hit sound of their own.',
  },
  {
    ...outpost,
    id: 'precise-dodge',
    issue: 'Collex-n58p.4',
    scene: 'tenement',
    level: 12,
    check:
      'Two elites stand before you, and this time they can hurt you. Dodge with Space at the last moment, just as the mark is full: a cyan ring, two rising tones and “Stamina” over you show that 15% of it came back. An early dodge gives nothing. Judge whether the timing feels fair and whether you notice the reward.',
  },
] as const;
