import type { SampleDef } from './types.ts';
export const DROP_SAMPLES: Record<string, SampleDef> = {};
for (const [index, gain] of [0.65, 0.82, 0.92, 1, 1.08, 1.17].entries()) {
  for (const kind of index === 5 ? ['artifact'] : ['weapon', 'armor']) {
    DROP_SAMPLES[`drop_${kind}_${index + 1}`] = {
      scope: 'core',
      group: 'loot',
      variants: 1,
      gain,
      pitchVar: index === 5 ? 0 : 0.01,
    };
  }
}
