import { outpost } from './reviewsCombat';

/** Steam, sparks and short circuits in place of rain. Part of `reviews`. */
export const airReviews = [
  {
    ...outpost,
    id: 'air-steam',
    issue: 'Collex-p7g9.3',
    level: 5,
    look: 'cyanotype_vault',
    check:
      'No rain here. Steam rises from grates and broken pipes along the walls. Fight inside it and check that enemies, attack marks and drops stay clear.',
  },
  {
    ...outpost,
    id: 'air-sparks',
    issue: 'Collex-p7g9.3',
    level: 5,
    look: 'subdeck_media',
    check:
      'No rain here. Walk along the walls: broken pipes spray a few sparks every few seconds, in the colour of the lamps. They should look like a loose contact, never like loot or an attack. Turn on Reduce flashing: they are gone.',
  },
  {
    ...outpost,
    id: 'air-arcs',
    issue: 'Collex-p7g9.3',
    level: 14,
    look: 'triptych_monolith',
    check:
      'No rain here. Walk along the walls: a short kinked discharge jumps at one broken pipe at a time and fades. It should be a small fault in the corner of your eye, never a warning. Turn on Reduce flashing: it is gone.',
  },
] as const;
