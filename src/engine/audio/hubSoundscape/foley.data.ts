/** Recipes of the mechanical and UI sounds. */

export type HubFoleyKind =
  'terminal_click' | 'mechanical_relay' | 'locker_latch' | 'calibration_servo' | 'ballast_click';

export interface HubFoleySpec {
  readonly id: HubFoleyKind;
  readonly durSec: number;
  readonly attackSec: number;
  readonly releaseSec: number;
  readonly filterType: 'bandpass' | 'highpass' | 'lowpass';
  readonly filterFreq: number;
  readonly sweepRatio: number;
  readonly q: number;
  readonly gain: number;
  readonly secondImpulseAtSec?: number;
  readonly reverbSend: number;
  readonly delaySend: number;
}

/**
 * Pure filtered-noise / foley definitions for Outpost-04 stations and UI.
 * Zero musical notes, zero harsh raw oscillator blips.
 */
export const HUB_FOLEY_SPECS: Readonly<Record<HubFoleyKind, HubFoleySpec>> = {
  terminal_click: {
    id: 'terminal_click',
    durSec: 0.032,
    attackSec: 0.001,
    releaseSec: 0.028,
    filterType: 'bandpass',
    filterFreq: 2400,
    sweepRatio: 0.65,
    q: 2.2,
    gain: 0.55,
    reverbSend: 0.08,
    delaySend: 0.02,
  },
  mechanical_relay: {
    id: 'mechanical_relay',
    durSec: 0.065,
    attackSec: 0.001,
    releaseSec: 0.035,
    filterType: 'bandpass',
    filterFreq: 1650,
    sweepRatio: 0.75,
    q: 2.6,
    gain: 0.62,
    secondImpulseAtSec: 0.018,
    reverbSend: 0.14,
    delaySend: 0.04,
  },
  locker_latch: {
    id: 'locker_latch',
    durSec: 0.14,
    attackSec: 0.002,
    releaseSec: 0.095,
    filterType: 'bandpass',
    filterFreq: 980,
    sweepRatio: 1.45,
    q: 1.9,
    gain: 0.68,
    secondImpulseAtSec: 0.038,
    reverbSend: 0.24,
    delaySend: 0.08,
  },
  calibration_servo: {
    id: 'calibration_servo',
    durSec: 0.18,
    attackSec: 0.004,
    releaseSec: 0.12,
    filterType: 'bandpass',
    filterFreq: 1320,
    sweepRatio: 1.35,
    q: 3.1,
    gain: 0.5,
    secondImpulseAtSec: 0.11,
    reverbSend: 0.2,
    delaySend: 0.06,
  },
  ballast_click: {
    id: 'ballast_click',
    durSec: 0.042,
    attackSec: 0.0008,
    releaseSec: 0.036,
    filterType: 'highpass',
    filterFreq: 2800,
    sweepRatio: 0.6,
    q: 1.4,
    gain: 0.45,
    reverbSend: 0.35,
    delaySend: 0.12,
  },
};
