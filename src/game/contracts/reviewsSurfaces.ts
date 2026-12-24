import { outpost } from './reviewsCombat';

/** Floors and walls with a surface set of their own. Part of `reviews`. */
export const surfaceReviews = [
  {
    ...outpost,
    id: 'drafting-vellum',
    issue: 'Collex-0ei',
    level: 20,
    look: 'schematic_vellum',
    check:
      'Floor and walls are white drafting vellum with pencil lines and thin red and blue arcs. You cannot die: fight the group and judge whether attack marks, enemies, drops and struck figures stand out at once, and whether any drawn arc looks like an attack. Outpost IV has the same sheet (REVIEW operators-at-work-iv).',
  },
  {
    ...outpost,
    id: 'amber-resin',
    issue: 'Collex-kqt',
    level: 9,
    weapon: 'rifle',
    look: 'amber_dew',
    check:
      'Floor and walls are black resin with golden drops and spore heads; nothing in the floor drifts any more. You cannot die: fight, and judge whether attack marks, enemies, drops and the golden pools stand out at once. Turn the camera low to see the walls.',
  },
  {
    ...outpost,
    id: 'prism-crystal',
    issue: 'Collex-dql',
    level: 16,
    weapon: 'rifle',
    look: 'polarized_prism',
    check:
      'Look at the floor and walls: ruby plates, dark blistered glass, a few turquoise and amber edges. Judge the still chevrons on single wall faces. In a fight, check that red attack warnings, enemies and loot stand out from the red floor.',
  },
] as const;
