import { outpost } from './reviewsCombat';

const landmark = { ...outpost, issue: 'Collex-otsx.5' } as const;
const judge =
  ' The enemies are gone. Walk round it: one clear shape from every side, worn edges, no plain box, only colours of this Zone, and nothing hides behind it that could hit you.';

/** The rebuilt centrepieces of the first Zones, one jump each. Part of `reviews`. */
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
    check: `The centrepiece of the Sub-deck stands beside you: seven reels on a crooked shaft like a spine, their tape run off to the floor.${judge}`,
  },
  {
    ...landmark,
    id: 'landmark-horns',
    level: 12,
    look: 'sodium_lightbox',
    check: `The centrepiece of the Sodium Lightbox stands beside you: loudspeaker horns on one spine, curled over like a tail, one torn off.${judge}`,
  },
] as const;
