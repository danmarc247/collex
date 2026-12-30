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
  entrance_arbiter: boss(2, 'sodium_lightbox'),
  entrance_regulator: boss(3, 'bloom_gallery'),
  entrance_coral: boss(4, 'white_void'),
  entrance_weaver: boss(5, 'splintered_web'),
  entrance_pale: boss(5, 'wet_room_finale'),
};
