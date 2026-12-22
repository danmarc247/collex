/** Furnace, molten metal and far hammering. */

import type { LayerDef } from '../../layerTypes';

export const FOUNDRY_LAYERS: readonly LayerDef[] = [
  {
    id: 'furnace_roar',
    tags: ['fire', 'machine', 'bed'],
    zones: { foundry: 0.9, vault: 0.15 },
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 260, q: 1.2 }],
      level: 0.28,
      sweep: { rate: 0.13, depth: 80 },
      amp: { rate: 0.3, depth: 0.4 },
    },
    reverb: 0.3,
    delay: 0,
  },
  {
    id: 'molten_crackle',
    tags: ['fire'],
    zones: { foundry: 0.6 },
    recipe: {
      kind: 'noiseBed',
      color: 'crackle',
      filters: [{ type: 'bandpass', freq: 1400, q: 0.8 }],
      level: 1.4,
      amp: { rate: 2.3, depth: 0.5 },
    },
    reverb: 0.2,
    delay: 0,
  },
  {
    id: 'hammering_far',
    tags: ['metal', 'distant', 'work'],
    zones: { foundry: 0.6, shaft: 0.3, alley: 0.2 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.09,
        attack: 0.001,
        release: 0.085,
        tone: { wave: 'square', freq: 210, level: 0.5 },
        noise: { color: 'white', filter: { type: 'bandpass', freq: 1800, q: 2 } },
        filter: { type: 'lowpass', freq: 2600, q: 0.7 },
        pitch: [0.9, 1.1],
      },
      interval: [3, 12],
      burst: [1, 4],
      gap: [0.35, 0.9],
      level: 0.9,
    },
    reverb: 0.9,
    delay: 0.35,
    positional: true,
    bearing: 0.3,
  },
];
