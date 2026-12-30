import type { SampleDef, SampleScope } from './types.ts';

/** One sound per boss, made of what its body is made of. Sources: `assets-src/sounds/entrance/`. */
const boss = (scope: SampleScope): SampleDef => ({
  group: 'entrance',
  scope,
  variants: 1,
  gain: 1,
  stereo: true,
  pitchVar: 0,
});

export const ENTRANCE_SAMPLES: Readonly<Record<string, SampleDef>> = {
  entrance_auditor: boss('sector-1'),
};
