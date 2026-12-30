import { outpost } from './reviewsCombat';

const landmark = { ...outpost, issue: 'Collex-otsx.5' } as const;
const judge =
  ' The enemies are gone. Walk round it: one clear shape from every side, worn edges, no plain box, only colours of this Zone, and nothing hides behind it that could hit you.';

/** The rebuilt centrepieces, one jump each. Part of `reviews`. */
export const landmarkReviews = [
  {
    ...landmark,
    id: 'landmark-cables',
    level: 5,
    look: 'corroded_noir',
    check: `The centrepiece of Corroded Noir stands beside you: a trunk of cables that came up through the floor, was cut and fell open.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-reels',
    level: 5,
    look: 'subdeck_media',
    check: `The centrepiece of the Sub-deck stands beside you: seven tape drums on a crooked shaft like a spine, their tape run off to the floor.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-horns',
    level: 12,
    look: 'sodium_lightbox',
    check: `The centrepiece of the Sodium Lightbox stands beside you: loudspeaker horns on one spine, curled over like a tail, one torn off. Two pale rims catch the lamps, one broken light burns deep in a throat.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-lamps',
    seed: 8,
    level: 12,
    look: 'sodium_lightbox',
    check: `The other centrepiece of the Sodium Lightbox stands beside you: a round bank of six-sided lamps on a neck of cables, a third of it torn out and hanging, one lamp still lit.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-resin',
    seed: 8,
    level: 16,
    look: 'amber_dew',
    check: `The centrepiece of Amber Dew stands beside you: a pipe that burst at its elbow, and the resin that poured out, set and snapped in the middle.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-bearing',
    seed: 8,
    level: 20,
    look: 'white_void',
    check: `The centrepiece of the White Void stands beside you: a bearing as tall as a room, burst open, its balls jammed at the bottom and one on the floor.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-door',
    level: 20,
    look: 'white_void',
    check: `The other centrepiece of the White Void stands beside you: a vault door punched through from the other side, its metal peeled out towards you.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-claw',
    level: 28,
    look: 'astrolabe_abyss',
    check: `The centrepiece of the Astrolabe Abyss stands beside you: two measuring jaws of unequal length that closed on a lens until it cracked and one tip broke off.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-screen',
    check: `The centrepiece of Outpost-04 stands beside you: a picture stretched like a hide in a bent frame and slashed, with one part that still shows something.${judge}`,
  },
] as const;
