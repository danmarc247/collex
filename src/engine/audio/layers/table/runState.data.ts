/** Layers that react to the run: friction, compliance and combat. */

import type { LayerDef } from '../../layerTypes';
import { all } from './shared';

export const RUN_STATE_LAYERS: readonly LayerDef[] = [
  {
    id: 'tape_hiss',
    tags: ['run', 'friction', 'texture'],
    zones: all(0.5),
    recipe: {
      kind: 'noiseBed',
      color: 'white',
      filters: [
        { type: 'highpass', freq: 5000, q: 0.5 },
        { type: 'lowpass', freq: 12000, q: 0.5 },
      ],
      level: 0.14,
      amp: { rate: 0.7, depth: 0.8, shape: 'square', smooth: 8 },
    },
    reverb: 0,
    delay: 0.1,
    reactsTo: 'friction',
  },
  {
    id: 'wrongness',
    tags: ['run', 'friction', 'drone'],
    zones: all(0.4),
    recipe: {
      kind: 'drone',
      wave: 'sine',
      freqs: [61, 122.9, 183.4],
      detune: 18,
      filters: [],
      level: 0.12,
      vibrato: { rate: 0.3, depth: 30 },
    },
    reverb: 0.4,
    delay: 0.3,
    reactsTo: 'friction',
  },
  {
    id: 'shimmer_air',
    tags: ['run', 'compliance', 'air'],
    zones: all(0.4),
    recipe: {
      kind: 'noiseBed',
      color: 'pink',
      filters: [{ type: 'bandpass', freq: 8000, q: 2 }],
      level: 0.8,
      amp: { rate: 0.2, depth: 0.4 },
      sweep: { rate: 0.05, depth: 1500 },
    },
    reverb: 0.6,
    delay: 0.3,
    reactsTo: 'compliance',
  },
  {
    id: 'combat_pressure',
    tags: ['run', 'combat', 'pressure'],
    zones: all(0.7),
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 120, q: 1.5 }],
      level: 0.48,
      sweep: { rate: 0.17, depth: 45 },
      amp: { rate: 0.11, depth: 0.3 },
    },
    reverb: 0.1,
    delay: 0,
    reactsTo: 'combat',
  },
];
