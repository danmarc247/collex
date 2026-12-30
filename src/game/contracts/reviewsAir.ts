import { outpost } from './reviewsCombat';

/** Steam, sparks and short circuits in place of rain, and the picture that breaks up. Part of `reviews`. */
export const airReviews = [
  {
    ...outpost,
    id: 'air-steam',
    issue: 'Collex-p7g9.3',
    level: 5,
    look: 'cyanotype_vault',
    check:
      'No rain here. Steam rises from grates and broken pipes along the walls. Nobody attacks. Walk through it and check that you stay clear to see, and that the plumes look like leaks, not like smoke from a fire.',
  },
  {
    ...outpost,
    id: 'air-sparks',
    issue: 'Collex-p7g9.3',
    level: 5,
    look: 'subdeck_media',
    check:
      'No rain here. Walk along the walls: broken pipes spray a few sparks every few seconds, in the colour of the lamps. They should look like a loose contact, never like loot or an attack. You hear each shower where it falls. Turn on Reduce flashing: they are gone.',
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
  {
    ...outpost,
    id: 'heavy-hits',
    issue: 'Collex-yjfy.5',
    level: 5,
    look: 'corroded_noir',
    check:
      'Every two seconds the whole picture breaks up in another way: blow, shockwave, beam, shot, explosion, hazard, ailment. In play this happens only when one hit takes a lot of health. Turn on Reduce flashing: only a still torn rim is left. The strength is in the options.',
  },
] as const;
