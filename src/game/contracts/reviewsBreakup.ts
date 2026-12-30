import { outpost } from './reviewsCombat';

/** Furniture that comes apart into its own pieces (change furniture-breakup). Part of `reviews`. */
export const breakupReviews = [
  {
    ...outpost,
    scene: 'tenement',
    id: 'furniture-breakup',
    issue: 'furniture-breakup',
    level: 5,
    weapon: 'halberd',
    check:
      'Every kind that can break stands in a lit hall; the enemies are gone. Swing at the first row, dodge through things, then take the gun from the bag and shoot at the rest. The red vessel in the middle of a group explodes. Judge whether the pieces come from the object, fly the way you struck, have weight, and lie flat at the end. Turn on Reduced motion and break one more: its pieces only fall apart. Open the jump again for new furniture.',
  },
] as const;
