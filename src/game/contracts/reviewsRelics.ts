import { outpost } from './reviewsCombat';

const pack = { ...outpost, issue: 'Collex-8lff.6', scene: 'tenement', level: 24 } as const;

/** The four relics that trade one thing for another, with calibrated peers to compare. Part of `reviews`. */
export const relicReviews = [
  {
    ...pack,
    id: 'relics-return',
    weapon: 'rifle',
    check:
      'You wear Returning Shot Visor and Second Blast Badge. Fire past the group at a wall: each shot turns once in two tight rings and flies back to you. Then use skills 1 to 4 on enemies that carry ailments: after 0.7 s the detonation repeats at the same place. Open the bag: the four relics lie beside items of the same slot at calibration 5. Judge whether the comparison says clearly what you gain, what it costs and what you lose.',
  },
  {
    ...pack,
    id: 'relics-pull',
    weapon: 'halberd',
    check:
      'You wear Undertow Hammer and Contagious Decoy Coat, and you burn and are poisoned for five minutes. Dodge with Space through the group: the decoy shows one sign per ailment, and enemies beside it catch both. Then strike: every third blow pulls the group in, and each blow costs energy. Turn on Reduced motion and mute the sound, then judge whether you still see both effects.',
  },
] as const;
