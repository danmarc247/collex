import { bp, hp, lp, noiseLayer as n, type SectorSoundDef, z } from './soundSetKit';
export const SECTOR1_ENEMY_LAYERS: Record<string, SectorSoundDef> = {
  // --- Proxy Frame (standin) -------------------------------------------------------------------------------
  aggro_standin: {
    layers: [
      z({
        freq: 95,
        attack: 0.06,
        sustain: 0.14,
        release: 0.22,
        shape: 2,
        slide: -0.6,
        filter: -520,
        volume: 0.85,
      }),
      n({ color: 'brown', dur: 0.34, attack: 0.04, release: 0.28, filter: bp(320, 2.4), sweep: 1.6 }, 0, 0.7),
    ],
    gain: 0.35,
    pitchVar: 0.04,
    reverb: 0.25,
    delay: 0.05,
    maxPerFrame: 3,
  },
  attack_standin: {
    layers: [
      z({ freq: 115, release: 0.14, shape: 1, slide: -5, volume: 0.9 }),
      n({ color: 'brown', dur: 0.12, attack: 0.002, release: 0.11, filter: lp(650) }, 0, 0.75),
    ],
    gain: 0.5,
    pitchVar: 0.05,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 3,
  },
  hurt_standin: {
    layers: [
      n({ color: 'pink', dur: 0.11, attack: 0.002, release: 0.1, filter: bp(1100, 1.8), sweep: 0.55 }),
      z({ freq: 190, release: 0.08, shape: 2, slide: -8, filter: -1200 }, 0, 0.55),
    ],
    gain: 0.4,
    pitchVar: 0.08,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 3,
  },
  move_standin: {
    layers: [
      n({ color: 'brown', dur: 0.075, attack: 0.004, release: 0.068, filter: bp(420, 1.4), sweep: 0.8 }),
    ],
    gain: 0.18,
    pitchVar: 0.1,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 4,
    minGapTicks: 6,
    maxDist: 16,
  },

  // --- Runner ---------------------------------------------------------------------------------
  aggro_runner: {
    layers: [
      z({ freq: 920, attack: 0.01, release: 0.14, shape: 1, slide: 28, volume: 0.85 }),
      n(
        { color: 'white', dur: 0.09, attack: 0.005, release: 0.08, filter: bp(2800, 3), sweep: 1.5 },
        0.01,
        0.4,
      ),
    ],
    gain: 0.3,
    pitchVar: 0.06,
    reverb: 0.2,
    delay: 0.05,
    maxPerFrame: 3,
  },
  attack_runner: {
    layers: [
      n({ color: 'white', dur: 0.12, attack: 0.002, release: 0.11, filter: hp(2600), sweep: 0.65 }),
      z({ freq: 1450, release: 0.07, shape: 2, slide: -55, filter: -4200 }, 0, 0.5),
    ],
    gain: 0.45,
    pitchVar: 0.07,
    reverb: 0.2,
    delay: 0.05,
    maxPerFrame: 3,
  },
  hurt_runner: {
    layers: [
      z({ freq: 1650, release: 0.06, shape: 1, slide: -45, volume: 0.8 }),
      n({ color: 'white', dur: 0.055, attack: 0.001, release: 0.05, filter: bp(3400, 2.5) }, 0, 0.55),
    ],
    gain: 0.35,
    pitchVar: 0.1,
    reverb: 0.18,
    delay: 0,
    maxPerFrame: 3,
  },
  move_runner: {
    layers: [n({ color: 'pink', dur: 0.045, attack: 0.001, release: 0.04, filter: bp(1800, 1.8) })],
    gain: 0.15,
    pitchVar: 0.12,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 4,
    minGapTicks: 4,
    maxDist: 14,
  },

  // --- Drone ----------------------------------------------------------------------------------
  aggro_drone: {
    layers: [
      z({
        freq: 780,
        attack: 0.04,
        sustain: 0.12,
        release: 0.14,
        shape: 0,
        slide: 6,
        tremolo: 0.45,
        repeatTime: 0.035,
      }),
      n(
        { color: 'white', dur: 0.24, attack: 0.03, release: 0.2, filter: bp(3200, 4.5), tremolo: 26 },
        0,
        0.35,
      ),
    ],
    gain: 0.3,
    pitchVar: 0.02,
    reverb: 0.25,
    delay: 0.12,
    maxPerFrame: 3,
  },
  attack_drone: {
    layers: [
      z({ freq: 1580, release: 0.11, shape: 5, slide: -38, bitCrush: 0.25, filter: -4500 }),
      n({ color: 'white', dur: 0.05, attack: 0.001, release: 0.045, filter: hp(3800) }, 0, 0.45),
    ],
    gain: 0.4,
    pitchVar: 0.03,
    reverb: 0.25,
    delay: 0.15,
    maxPerFrame: 3,
  },
  hurt_drone: {
    layers: [
      n({ color: 'white', dur: 0.13, attack: 0.001, release: 0.12, filter: bp(2900, 2.2), tremolo: 38 }),
      z({ freq: 1120, release: 0.09, shape: 5, slide: -40, bitCrush: 0.55 }, 0, 0.6),
    ],
    gain: 0.35,
    pitchVar: 0.06,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 3,
  },
  move_drone: {
    layers: [
      z({
        freq: 185,
        attack: 0.03,
        sustain: 0.12,
        release: 0.08,
        shape: 1,
        tremolo: 0.35,
        repeatTime: 0.04,
        filter: -900,
      }),
      n(
        { color: 'pink', dur: 0.22, attack: 0.03, release: 0.18, filter: bp(620, 2.8), tremolo: 22 },
        0,
        0.45,
      ),
    ],
    gain: 0.2,
    pitchVar: 0.03,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 18,
  },

  // --- Enforcer -------------------------------------------------------------------------------
  aggro_enforcer: {
    layers: [
      z({ freq: 62, attack: 0.05, sustain: 0.18, release: 0.28, shape: 2, slide: -0.8, filter: -360 }),
      z({ freq: 240, release: 0.32, shape: 0, modulation: 2.8, volume: 0.65 }, 0.04, 0.6),
      n({ color: 'brown', dur: 0.42, attack: 0.02, release: 0.38, filter: lp(380) }, 0, 0.8),
    ],
    gain: 0.55,
    pitchVar: 0.02,
    reverb: 0.35,
    delay: 0.1,
    maxPerFrame: 2,
  },
  attack_enforcer: {
    layers: [
      z({ freq: 54, release: 0.34, shape: 0, slide: -2.2, volume: 1 }),
      n({ color: 'brown', dur: 0.32, attack: 0.002, release: 0.3, filter: lp(450) }, 0, 0.9),
      n({ color: 'pink', dur: 0.14, attack: 0.002, release: 0.13, filter: bp(1400, 2.5) }, 0.01, 0.45),
    ],
    gain: 0.65,
    pitchVar: 0.03,
    reverb: 0.4,
    delay: 0.12,
    maxPerFrame: 2,
  },
  hurt_enforcer: {
    layers: [
      z({
        freq: 118,
        attack: 0.01,
        sustain: 0.08,
        release: 0.24,
        shape: 2,
        slide: -2.5,
        modulation: 1.9,
        filter: -900,
      }),
      n(
        { color: 'brown', dur: 0.24, attack: 0.005, release: 0.22, filter: bp(480, 3.2), sweep: 0.65 },
        0,
        0.65,
      ),
    ],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.3,
    delay: 0.08,
    maxPerFrame: 2,
  },
  move_enforcer: {
    layers: [
      z({ freq: 65, release: 0.14, shape: 0, slide: -2.5 }),
      n({ color: 'brown', dur: 0.14, attack: 0.002, release: 0.13, filter: lp(320) }, 0, 0.8),
    ],
    gain: 0.35,
    pitchVar: 0.04,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 22,
  },

  // --- Heretic --------------------------------------------------------------------------------
  aggro_heretic: {
    layers: [
      n({ color: 'pink', dur: 0.42, attack: 0.08, release: 0.32, filter: bp(640, 4.5), sweep: 2.3 }),
      z(
        { freq: 310, attack: 0.06, release: 0.28, shape: 0, slide: 4, tremolo: 0.3, repeatTime: 0.05 },
        0.02,
        0.5,
      ),
    ],
    gain: 0.4,
    pitchVar: 0.05,
    reverb: 0.5,
    delay: 0.25,
    maxPerFrame: 3,
  },
  attack_heretic: {
    layers: [
      z({ freq: 620, attack: 0.01, release: 0.24, shape: 2, slide: -18, modulation: 2.2, filter: -2600 }),
      n(
        { color: 'pink', dur: 0.26, attack: 0.004, release: 0.24, filter: bp(1800, 3.2), sweep: 0.5 },
        0,
        0.7,
      ),
    ],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.5,
    delay: 0.3,
    maxPerFrame: 3,
  },
  hurt_heretic: {
    layers: [
      z({ freq: 880, release: 0.14, shape: 5, slide: 22, bitCrush: 0.45, filter: -3200 }),
      n({ color: 'pink', dur: 0.14, attack: 0.002, release: 0.13, filter: bp(2200, 4) }, 0, 0.5),
    ],
    gain: 0.4,
    pitchVar: 0.07,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 3,
  },
  move_heretic: {
    layers: [n({ color: 'pink', dur: 0.15, attack: 0.03, release: 0.11, filter: bp(1600, 2.2), sweep: 1.3 })],
    gain: 0.2,
    pitchVar: 0.08,
    reverb: 0.25,
    delay: 0.05,
    maxPerFrame: 3,
    minGapTicks: 8,
    maxDist: 16,
  },
};
