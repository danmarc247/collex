/** Dedicated emitter whine heard during the finale's Silence until beat 360 snaps it off. */

import type { LayerDef } from '../../layerTypes';

export const FINALE_EMITTER_WHINE_ID = 'finale_emitter_whine';

export const FINALE_SILENCE_LAYERS: readonly LayerDef[] = [
  {
    id: FINALE_EMITTER_WHINE_ID,
    tags: ['emitter', 'electric'],
    zones: {},
    recipe: {
      kind: 'drone',
      wave: 'sine',
      freqs: [2480, 4960],
      detune: 7,
      filters: [{ type: 'bandpass', freq: 2600, q: 3.5 }],
      level: 0.055,
      amp: { rate: 0.37, depth: 0.22 },
      vibrato: { rate: 0.19, depth: 18 },
    },
    reverb: 0.45,
    delay: 0.15,
  },
];
