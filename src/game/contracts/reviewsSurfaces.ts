import { outpost } from './reviewsCombat';

/** Floors and walls with a surface set of their own. Part of `reviews`. */
export const surfaceReviews = [
  {
    ...outpost,
    id: 'floor-paint',
    issue: 'Collex-xohe.8',
    level: 8,
    look: 'corroded_noir',
    check:
      'Thirty enemies stand round you and you cannot die. Strike them down, then stand still and look at the floor close up: the splashes have hard, torn edges, thin places show the slabs, fresh paint shines on its ridges and turns matt within 20 seconds. Compare with style-refs/ref-08.jpg.',
  },
  {
    ...outpost,
    id: 'floor-paint-white',
    issue: 'Collex-xohe.9',
    level: 20,
    look: 'white_void',
    check:
      'The same fight on a white floor. Judge whether red stays red where it is thin (it should stain the floor, not turn pink) and whether enemies, warnings and drops still stand out on top of it.',
  },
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
