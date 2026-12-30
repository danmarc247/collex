import type { TilesetId } from '../../../src/game/view/level/tilesets';

/** Floors and walls of build 131, measured with `surfacePatch.ts`: mean linear colours, grain near the camera, repeat of the scan across a room. */
export const BUILD_131: Readonly<
  Record<TilesetId, { floor: readonly number[]; wall: readonly number[]; grain: number; repeat: number }>
> = {
  projection_sanctuary: {
    floor: [0.03785, 0.0389, 0.04123],
    wall: [0.01913, 0.02357, 0.02454],
    grain: 0.0234,
    repeat: 0.092,
  },
  hub_foundry: {
    floor: [0.04494, 0.03855, 0.03473],
    wall: [0.03766, 0.03345, 0.03064],
    grain: 0.1781,
    repeat: 0.316,
  },
  hub_gallery: {
    floor: [0.03556, 0.03478, 0.03834],
    wall: [0.02429, 0.02365, 0.02978],
    grain: 0.2679,
    repeat: 0.551,
  },
  hub_bleach: {
    floor: [0.88505, 0.88516, 0.91052],
    wall: [0.54735, 0.54836, 0.56963],
    grain: 0.1112,
    repeat: 0.3,
  },
  hub_collapse: {
    floor: [0.03635, 0.03675, 0.03801],
    wall: [0.02452, 0.02248, 0.02375],
    grain: 0.13,
    repeat: 0.356,
  },
  corroded_noir: {
    floor: [0.03555, 0.03644, 0.03862],
    wall: [0.03212, 0.03248, 0.03553],
    grain: 0.1659,
    repeat: 0.717,
  },
  subdeck_media: {
    floor: [0.04097, 0.04358, 0.04733],
    wall: [0.03893, 0.03997, 0.04278],
    grain: 0.0618,
    repeat: 0.194,
  },
  sodium_lightbox: {
    floor: [0.08602, 0.07809, 0.06776],
    wall: [0.04999, 0.04658, 0.04311],
    grain: 0.1373,
    repeat: 0.316,
  },
  ferrofluid_forge: {
    floor: [0.13143, 0.09128, 0.06505],
    wall: [0.03923, 0.03274, 0.03075],
    grain: 0.0671,
    repeat: 0.224,
  },
  splintered_web: {
    floor: [0.02879, 0.02973, 0.03178],
    wall: [0.02946, 0.03002, 0.03112],
    grain: 0.0488,
    repeat: 0.158,
  },
  bloom_gallery: {
    floor: [0.04034, 0.03972, 0.04316],
    wall: [0.02431, 0.02336, 0.02914],
    grain: 0.0542,
    repeat: 0.296,
  },
  white_void: {
    floor: [0.82169, 0.82149, 0.86063],
    wall: [0.49373, 0.49369, 0.52487],
    grain: 0.0883,
    repeat: 0.383,
  },
  astrolabe_abyss: {
    floor: [0.03579, 0.03823, 0.0437],
    wall: [0.03138, 0.03286, 0.03703],
    grain: 0.0383,
    repeat: 0.225,
  },
  synaptic_cortex: {
    floor: [0.04403, 0.04317, 0.0461],
    wall: [0.02367, 0.02403, 0.02498],
    grain: 0.0344,
    repeat: 0.186,
  },
  schematic_vellum: {
    floor: [0.94015, 0.93165, 0.88931],
    wall: [0.55797, 0.559, 0.53776],
    grain: 0.1142,
    repeat: 0.263,
  },
  amber_dew: {
    floor: [0.06261, 0.04925, 0.04026],
    wall: [0.0391, 0.0324, 0.02683],
    grain: 0.4633,
    repeat: 0.911,
  },
  cyanotype_vault: {
    floor: [0.07382, 0.08968, 0.13178],
    wall: [0.0327, 0.04064, 0.06053],
    grain: 0.4353,
    repeat: 0.183,
  },
  triptych_monolith: {
    floor: [0.03639, 0.0365, 0.03808],
    wall: [0.0228, 0.02239, 0.02483],
    grain: 0.1243,
    repeat: 0.334,
  },
  polarized_prism: {
    floor: [0.04241, 0.01328, 0.01651],
    wall: [0.04248, 0.01396, 0.01618],
    grain: 0.2518,
    repeat: 0.714,
  },
  frost_monolith: {
    floor: [0.69534, 0.74268, 0.81537],
    wall: [0.3528, 0.37931, 0.43596],
    grain: 0.1311,
    repeat: 0.644,
  },
  wet_room_finale: {
    floor: [0.03335, 0.03368, 0.03446],
    wall: [0.03273, 0.03078, 0.03216],
    grain: 0.1203,
    repeat: 0.278,
  },
};
