import { outpost } from './reviewsCombat';

const check =
  'The enemies are gone and you stand among barrels, machines, lamps and, where there is one, the landmark. Judge whether they belong together: one ink line, one kind of worn edge and foot dirt, grain you can tell apart on paint, bare metal, concrete and rubber, and only colours of this Zone. The red barrel is meant to stay red, because it explodes. Then look at the enemies of the Zone in Debug → travel: they should come from the same place.';

/** Furniture, machines and landmarks, one jump per Sector. Part of `reviews`. */
export const objectReviews = [
  { ...outpost, id: 'objects-one', issue: 'art-direction-overhaul', level: 5, look: 'corroded_noir', check },
  {
    ...outpost,
    id: 'objects-two',
    issue: 'art-direction-overhaul',
    level: 12,
    look: 'ferrofluid_forge',
    check,
  },
  {
    ...outpost,
    id: 'objects-three',
    issue: 'art-direction-overhaul',
    level: 14,
    look: 'polarized_prism',
    check,
  },
  { ...outpost, id: 'objects-four', issue: 'art-direction-overhaul', level: 20, look: 'white_void', check },
  {
    ...outpost,
    id: 'objects-five',
    issue: 'art-direction-overhaul',
    level: 25,
    look: 'astrolabe_abyss',
    check,
  },
] as const;
