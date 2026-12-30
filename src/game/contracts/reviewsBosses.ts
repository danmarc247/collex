import { outpost } from './reviewsCombat';

/**
 * The bodies of the bosses, one jump per boss. The Ochre Sovereign stands in `immune-boss`, the Ink Colossus in
 * `white-boss-fight`. Part of `reviews`.
 */
export const bossReviews = [
  {
    ...outpost,
    id: 'boss-leviathan',
    issue: 'art-direction-overhaul',
    level: 14,
    look: 'sodium_lightbox',
    check:
      'You cannot die. The Cobalt Leviathan stands before you with a smelter and a brute of its Sector: a bare spine bent over open frames, broken pieces of a ring behind the shoulders, two hooks for arms, a skirt of torn hull plates. Judge whether it looks like the largest of the same crew, whether one verdigris cut is its only light, and whether nothing about it is funny.',
  },
  {
    ...outpost,
    id: 'boss-dreadnought',
    issue: 'art-direction-overhaul',
    level: 18,
    look: 'triptych_monolith',
    check:
      'You cannot die. The Chrome Dreadnought stands before you with a warden and a sentinel of its Sector: black mirrored shells, a head sunk behind a collar, two long rails over the shoulders, one of them sheared off. Judge whether the calm shells read as one body and not as stacked boxes, and whether the chrome stays on the edges.',
  },
  {
    ...outpost,
    id: 'boss-wraith',
    issue: 'art-direction-overhaul',
    level: 25,
    look: 'astrolabe_abyss',
    check:
      'You cannot die. The Masked Wraith stands before you with an enforcer and an arbiter of its Sector: behind it stands a black polished pane with the outline of a head and shoulders cut out of it, torn into level slices; its blank mask slides away in three pieces. Walk around it and let it strike. Judge whether the empty outline is clear from above, whether the pane follows the body, and whether the long blade reads as the arm that strikes.',
  },
  {
    ...outpost,
    id: 'boss-sovereign',
    issue: 'art-direction-overhaul',
    level: 30,
    weapon: 'rifle',
    look: 'wet_room_finale',
    check:
      'You cannot die. The Pale Sovereign stands before you with two operatives of its court: smooth white shells over black, a broken ring of blades behind the head, one red cut, an open chest with an empty hook. Judge whether it is the most frightening body of the game and still belongs to the three beside it.',
  },
] as const;
