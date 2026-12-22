/** The city far away. */

import type { LayerDef } from '../../layerTypes';
import { FORMANTS } from './shared';

export const CITY_LAYERS: readonly LayerDef[] = [
  {
    id: 'foghorn',
    tags: ['distant', 'harbour'],
    zones: { street: 0.7, alley: 0.5, flooded: 0.6, shaft: 0.3, tenement: 0.2 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 4.8,
        attack: 1.2,
        release: 2.6,
        tone: { wave: 'sawtooth', freq: 82, detune: 14, glide: [0.98, 1, 0.99] },
        filter: { type: 'lowpass', freq: 380, q: 0.8 },
      },
      interval: [40, 90],
      level: 0.16,
    },
    reverb: 0.8,
    delay: 0.45,
    positional: true,
    bearing: -1.9,
  },
  {
    id: 'traffic_wash',
    tags: ['distant', 'city'],
    zones: { street: 0.7, alley: 0.4, tenement: 0.3, breakroom: 0.08 },
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 380, q: 0.6 }],
      level: 0.26,
      sweep: { rate: 0.02, depth: 120 },
      amp: { rate: 0.03, depth: 0.5 },
    },
    reverb: 0.3,
    delay: 0,
  },
  {
    id: 'maglev_pass',
    tags: ['distant', 'city', 'machine'],
    zones: { street: 0.5, shaft: 0.4, alley: 0.3 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 7,
        attack: 3,
        release: 3.5,
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 650, q: 1.2 }, sweep: 1.9 },
        tone: { wave: 'sine', freq: 55, glide: [0.92, 1.08], level: 0.6 },
      },
      interval: [25, 60],
      level: 0.22,
      spread: 0.9,
    },
    reverb: 0.6,
    delay: 0.1,
  },
  {
    id: 'sirens_far',
    tags: ['distant', 'city'],
    zones: { street: 0.35, alley: 0.25, tenement: 0.15 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 9,
        attack: 2.5,
        release: 4,
        tone: { wave: 'sine', freq: 640, glide: [1, 1.33, 1.02, 1.3, 1] },
        filter: { type: 'lowpass', freq: 1300, q: 0.5 },
      },
      interval: [30, 80],
      level: 0.05,
      spread: 0.9,
    },
    reverb: 0.9,
    delay: 0.4,
  },
  {
    id: 'pa_announce',
    tags: ['voice', 'texture', 'city'],
    zones: { street: 0.5, alley: 0.3, foundry: 0.3, breakroom: 0.25, vault: 0.2, shaft: 0.2 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 3.2,
        attack: 0.05,
        release: 0.3,
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 1400, q: 1.1 } },
        babble: { syllables: [7, 14], formants: FORMANTS },
        filter: { type: 'highpass', freq: 380, q: 0.7 },
      },
      interval: [22, 55],
      level: 0.95,
    },
    reverb: 0.7,
    delay: 0.8,
    positional: true,
    bearing: 0.6,
  },
];
