import { outpost } from './reviewsCombat';

/** The bodies of the minor enemies, one jump per Sector. Part of `reviews`. */
export const figureReviews = [
  {
    ...outpost,
    id: 'sector-one-crew',
    issue: 'art-direction-overhaul',
    level: 12,
    look: 'corroded_noir',
    check:
      'You cannot die. The five roles of Sector I stand around you: the wrapped Proxy Frame with a mask in slices, the runner stripped down to claws and blades, the enforcer behind plates with a glass head, the heretic with hoses, coat and insulators, the bell drone on hanging legs. Judge whether they look as well made as a boss, whether outline and one hot lens tell them apart, and whether no foot slides.',
  },
] as const;
