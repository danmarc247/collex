import { outpost } from './reviewsCombat';

/** Abstract neon pictures on screens, gates and light walls. Part of `reviews`. */
export const pictureReviews = [
  {
    ...outpost,
    id: 'neon-pictures',
    issue: 'Collex-pmil.8',
    level: 5,
    look: 'corroded_noir',
    check:
      'You stand before a screen on the wall; the enemies are gone. Watch it for half a minute: one drawing in the two neon hues of the Zone, slower than you breathe. It should look like a device that belongs to this wall, and never catch your eye in a fight. Walk to the gate: a small one hangs under its far beam. Turn the camera towards a light wall and zoom out to see the same drawing printed on it. Put &tileset=white_void, amber_dew, frost_monolith or any other Zone behind the address: each has a drawing of its own. With Reduced motion or Reduce flashing on it stands still. The lowest two quality levels have no screens.',
  },
] as const;
