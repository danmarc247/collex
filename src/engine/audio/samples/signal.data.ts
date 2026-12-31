import { BREAK_KINDS } from '../../pictureBreak.ts';
import type { SampleDef } from './types.ts';

/** Sounds of the broken signal: critical hits on the player, and what sprays and discharges in the Zones. */
export const SIGNAL_SAMPLES: Readonly<Record<string, SampleDef>> = {
  // At the ears of the player and as wide as the picture that breaks.
  ...Object.fromEntries(
    BREAK_KINDS.map((kind): [string, SampleDef] => [
      `break_${kind}`,
      { scope: 'core', group: 'hit', variants: 4, gain: 1, stereo: true, pitchVar: 0.015 },
    ]),
  ),
  // At the places that discharge, spray and leak.
  fault_fire: { scope: 'sector-2', group: 'machine', variants: 4, gain: 1, pitchVar: 0.09 },
  fault_sump: { scope: 'sector-5', group: 'machine', variants: 4, gain: 1, pitchVar: 0.11 },
  fault_arc: { scope: 'core', group: 'machine', variants: 6, gain: 1, pitchVar: 0.06 },
  fault_sparks: { scope: 'core', group: 'machine', variants: 6, gain: 1, pitchVar: 0.08 },
  fault_steam: { scope: 'core', group: 'machine', variants: 6, gain: 1, pitchVar: 0.08 },
};
