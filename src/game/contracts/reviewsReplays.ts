import { outpost } from './reviewsCombat';

const replay = {
  ...outpost,
  issue: 'scaled-route-board',
  look: 'white_void',
  level: 27,
  weapon: 'rifle',
} as const;

/** The replay board, one replay with each contract, and a side room. Part of `reviews`. */
export const replayReviews = [
  {
    ...outpost,
    id: 'replay-board',
    issue: 'scaled-route-board',
    level: 27,
    check:
      'All 15 Zones count as cleared. Open the gate: the first button is an ordinary replay, then come three contracts with threat and reward, the last one a pair. Pick another Zone from the list, use the board with keyboard and gamepad too, and judge whether you can choose within a few seconds. Then leave the Zone early and open a gate again: the run goes on.',
  },
  {
    ...replay,
    id: 'contract-overpopulation',
    look: 'corroded_noir',
    check:
      'You stand before the largest pack. The floor has as many enemies as always, in fewer and larger packs. You cannot die. Judge whether a pack is still readable and whether you can always get away.',
  },
  {
    ...replay,
    id: 'contract-blackout',
    check:
      'You stand beside a circle on a white floor. Its lamps light up one after another and the middle goes dark, then the power returns with one stroke. Judge whether the warning is long enough to walk out. Repeat with the sound off, with Reduced motion and with Reduce flashing.',
  },
  {
    ...replay,
    id: 'contract-hierarchy',
    look: 'splintered_web',
    check:
      'You stand before an elite that took the place of an ordinary enemy. You cannot die. Fight through two rooms and judge whether there are too many elites at once.',
  },
  {
    ...replay,
    id: 'contract-recursion',
    check:
      'A boss stands before you and uses patterns of its next phase from the start. You cannot die. Judge whether every attack is still announced and can be dodged.',
  },
  {
    ...replay,
    id: 'contract-corruption',
    look: 'splintered_web',
    check:
      'You stand before an enemy with two modifiers. You cannot die. Judge whether both can be read from its look and its bar, and whether the pair feels fair.',
  },
  {
    ...replay,
    id: 'side-room',
    seed: 1,
    look: 'bloom_gallery',
    check:
      'You stand on the last floor beside its side room, marked by a teal ring on the map. Start it with F and stay in the ring until the inner ring has filled it. It wakes a pack that is there anyway and pays Alloy & Bolts and one stim. Judge whether it is clear what to do, and whether leaving it alone feels fine.',
  },
] as const;
