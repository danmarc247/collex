import type { SampleDef } from './types.ts';

/** One sound per boss, made of what its body is made of. Sources: `assets-src/sounds/entrance/`. */
const boss = (sector: 1 | 2 | 3 | 4 | 5, place: string): SampleDef => ({
  group: 'entrance',
  scope: `sector-${sector}`,
  place,
  variants: 1,
  gain: 1,
  stereo: true,
  pitchVar: 0,
});

/** Each loads with the Zone its boss waits in. */
export const ENTRANCE_SAMPLES: Readonly<Record<string, SampleDef>> = {
  entrance_auditor: boss(1, 'corroded_noir'),
  entrance_deck: boss(1, 'subdeck_media'),
  entrance_architect: boss(1, 'cyanotype_vault'),
  entrance_arbiter: boss(2, 'sodium_lightbox'),
  entrance_copper: boss(2, 'ferrofluid_forge'),
  entrance_amber: boss(2, 'amber_dew'),
  entrance_cobalt: boss(2, 'amber_dew'),
  entrance_regulator: boss(3, 'bloom_gallery'),
  entrance_warden: boss(3, 'triptych_monolith'),
  entrance_ruby: boss(3, 'polarized_prism'),
  entrance_coral: boss(4, 'white_void'),
  entrance_compass: boss(4, 'schematic_vellum'),
  entrance_gold: boss(4, 'frost_monolith'),
  entrance_weaver: boss(5, 'splintered_web'),
  entrance_parallax: boss(5, 'astrolabe_abyss'),
  entrance_cortex: boss(5, 'synaptic_cortex'),
  entrance_pale: boss(5, 'wet_room_finale'),
};
