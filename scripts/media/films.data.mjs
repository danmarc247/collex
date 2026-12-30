/**
 * Silent looping films for the five Outposts and three showcase Combat Zones (8 films total).
 * Each is rendered from its own Ming still with both LTX-2.5 and MiniMax H3; the stronger take wins.
 */
const LOCK =
  'Locked static camera, no camera movement, no zoom, no cuts. Keep the black and white ink engraving style and the single red part intact. Slow, deliberate, mechanical motion returning smoothly to the opening frame.';

const motion = (action) => `${action} ${LOCK}`;

export const FILMS = {
  projection_sanctuary: {
    reel: 'memory',
    seed: 5101,
    prompt: motion(
      'Inside the packed wall of heavy optical barrels, concentric iris blades slowly open and close in unison while a soft band of light glides across the dark glass lenses and ribbed cables breathe faintly.',
    ),
  },
  hub_foundry: {
    reel: 'nerve',
    seed: 5105,
    prompt: motion(
      'The curved iron ribs of the blast furnace breathe outward and inward slowly as the bright stream of molten metal pours steadily into the dark ladle and the bellows compress and expand in a calm rhythm.',
    ),
  },
  hub_gallery: {
    reel: 'plume',
    seed: 5109,
    prompt: motion(
      'The gigantic ribbed blades of the half-open iris shutter rotate slowly in opposite directions, widening the dark central tunnel slightly and closing back smoothly as crisp light passes along the steel edges.',
    ),
  },
  hub_bleach: {
    reel: 'reliquary',
    seed: 5113,
    prompt: motion(
      'The enormous pale sheets of paper glide smoothly over the polished metal rollers while thin sharp shadow lines drift slowly across the clean folds.',
    ),
  },
  hub_collapse: {
    reel: 'eclipse',
    seed: 5117,
    prompt: motion(
      'A hard diagonal beam of cold light sweeps slowly across the buckled lattice girders and taut steel cables of the collapsed mast, catching fine riveted edges as tiny dust specks drift gently.',
    ),
  },
  corroded_noir: {
    reel: 'spine',
    seed: 5102,
    prompt: motion(
      'The colossal riveted steel vertebrae shift and breathe slowly by a few millimetres while hanging cable tendons sway gently and thin vertical streams of water run smoothly down the corroded plates.',
    ),
  },
  ferrofluid_forge: {
    reel: 'ferro',
    seed: 5107,
    prompt: motion(
      'The sharp glossy black ferrofluid spikes between the two massive iron pole shoes rise, stretch, and recede in a slow magnetic wave along the field lines while crisp rim light glides over the metallic ridges.',
    ),
  },
  astrolabe_abyss: {
    reel: 'armillary',
    seed: 5119,
    prompt: motion(
      'Looking straight down the shaft, the nested engraved toothed rings and tilted armillary hoops counter-rotate slowly and steadily around the dark centre, tick marks catching crisp pale light.',
    ),
  },
};
