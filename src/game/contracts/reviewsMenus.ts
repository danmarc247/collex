import { outpost } from './reviewsCombat';

/** How the menus move. Part of `reviews`. */
export const menuReviews = [
  {
    ...outpost,
    id: 'menu-motion',
    issue: 'Collex-xohe.13',
    level: 30,
    check:
      'You carry one item of each rarity. Open and close the bag, the skills, the maps, the stash and the pause menu; every panel comes from its own edge. In the bag click several items: the frame travels, the numbers count, the card fades over. Equip one and watch the slot and the values. Switch panels as fast as you can: nothing may stay behind. Then try Reduced motion and Reduce flashing. Judge whether anything feels slow, busy or missing.',
  },
] as const;
