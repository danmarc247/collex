import { outpost } from './reviewsCombat';

/** What each rarity is good for. Part of `reviews`. */
export const itemReviews = [
  {
    ...outpost,
    id: 'tier-roles',
    issue: 'Collex-h2sh.2',
    level: 30,
    check:
      'You wear an Epic chest piece and carry one of each rarity. Open the bag and click them in turn. The first line says what the rarity is for: base stats, a possible peak roll, replaceable affixes, a pair, a unique skill change, fixed affixes. On the Artifact, read DRAWBACK and LOST before you equip it. Judge whether a line is unclear or too long.',
  },
  {
    ...outpost,
    id: 'workshop-bench',
    issue: 'Collex-307j.3',
    level: 24,
    check:
      'You stand at the Reforge Terminal with money and spare boots. Press the interact key and scroll to WORKSHOP. Extract a module from the Uncommon boots, imprint it on the Common ones, protect a module, overclock the worn pair. Then REROLL the first module of the worn boots: four rolls are refused already, so refuse one more and choose from three. Cancel at least once. Judge whether COST, GAIN and LOSS are clear before you confirm.',
  },
] as const;
