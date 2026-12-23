import { bp, hp, lp, noiseLayer as n, type SectorSoundDef, z } from '../soundSetKit';

export const WORLD_SOUNDS = {
  // --- world ------------------------------------------------------------------------------------
  level: {
    layers: [
      // Dramatic Unit Level-Up: D2 sub-surge + ascending D4 -> A4 -> D5 -> A5 harmonic fanfare + turbine air release
      z({ freq: 73.4, attack: 0.01, sustain: 0.18, release: 0.85, shape: 0, slide: -0.35, volume: 0.95 }),
      n({ color: 'brown', dur: 0.7, attack: 0.005, release: 0.65, filter: lp(320) }, 0, 0.85),
      z({ freq: 293.7, attack: 0.015, release: 0.95, shape: 0, volume: 0.62 }, 0.03),
      z({ freq: 440, attack: 0.02, release: 1.05, shape: 0, volume: 0.58 }, 0.11),
      z({ freq: 587.3, attack: 0.025, release: 1.25, shape: 0, volume: 0.55 }, 0.19),
      z(
        { freq: 880, attack: 0.03, release: 1.4, shape: 0, tremolo: 0.2, repeatTime: 0.1, volume: 0.48 },
        0.28,
      ),
      n(
        { color: 'pink', dur: 1.5, attack: 0.12, release: 1.3, filter: bp(2200, 1.4), sweep: 1.6 },
        0.08,
        0.42,
      ),
    ],
    gain: 1.05,
    pitchVar: 0,
    reverb: 0.82,
    delay: 0.55,
    maxPerFrame: 1,
  },
  exitOpen: {
    layers: [
      // Dramatic Blast-Door Unseal + D4 -> A4 Zone Clearance Beacon
      n({ color: 'white', dur: 0.035, attack: 0.0005, release: 0.03, filter: hp(1500) }),
      n({ color: 'white', dur: 0.035, attack: 0.0005, release: 0.03, filter: hp(1200) }, 0.08, 0.85),
      z({ freq: 73.4, attack: 0.02, sustain: 0.35, release: 0.8, shape: 0, slide: -0.4, volume: 0.95 }, 0.14),
      n({ color: 'brown', dur: 0.95, attack: 0.04, release: 0.85, filter: lp(420), sweep: 0.4 }, 0.14, 0.85),
      z({ freq: 293.7, attack: 0.02, sustain: 0.28, release: 0.9, shape: 0, volume: 0.6 }, 0.3),
      z({ freq: 440, attack: 0.03, sustain: 0.32, release: 1.15, shape: 0, volume: 0.55 }, 0.42),
    ],
    gain: 0.95,
    pitchVar: 0,
    reverb: 0.74,
    delay: 0.56,
    maxPerFrame: 1,
    maxDist: 60,
  },
  bark: {
    layers: [
      z({
        freq: 600,
        sustain: 0.25,
        release: 0.08,
        shape: 4,
        bitCrush: 0.5,
        tremolo: 0.7,
        repeatTime: 0.05,
        filter: 900,
      }),
      n({ color: 'white', dur: 0.35, attack: 0.01, release: 0.1, filter: bp(1600, 3), tremolo: 11 }, 0, 0.8),
    ],
    gain: 0.45,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.6,
    maxPerFrame: 1,
    minGapTicks: 30,
  },
  ballast_tink: {
    layers: [
      z({ freq: 3400, release: 0.05, shape: 1 }),
      n({ color: 'white', dur: 0.015, attack: 0.0005, release: 0.014, filter: hp(5000) }, 0, 0.6),
    ],
    gain: 0.2,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0.2,
    maxPerFrame: 2,
    maxDist: 14,
  },
  // --- zone tension & boss climax ---------------------------------------------------------------
  tensionEscalate: {
    layers: [
      // Low metallic generator hum + relay pulse stepping up a tension band.
      z({
        freq: 72,
        attack: 0.04,
        sustain: 0.22,
        release: 0.36,
        shape: 2,
        slide: 0.8,
        filter: -380,
        volume: 0.85,
      }),
      z(
        {
          freq: 460,
          attack: 0.005,
          sustain: 0.05,
          release: 0.14,
          shape: 5,
          bitCrush: 0.25,
          filter: -2200,
          volume: 0.55,
        },
        0.03,
        0.55,
      ),
      n(
        { color: 'brown', dur: 0.45, attack: 0.015, release: 0.4, filter: bp(220, 2.2), sweep: 0.65 },
        0,
        0.7,
      ),
      n(
        { color: 'pink', dur: 0.32, attack: 0.06, release: 0.24, filter: bp(1650, 4.5), sweep: 1.35 },
        0.05,
        0.35,
      ),
    ],
    gain: 0.65,
    pitchVar: 0.03,
    reverb: 0.55,
    delay: 0.35,
    maxPerFrame: 1,
    minGapTicks: 20 * 60,
  },
  bossArrivalKlaxon: {
    layers: [
      // Dark D-tritone (D4/Ab4) industrial warning horn + chest-thumping D1 pressure drop
      z(
        {
          freq: 293.7,
          attack: 0.02,
          sustain: 0.42,
          release: 0.22,
          shape: 2,
          slide: -1.4,
          tremolo: 0.35,
          repeatTime: 0.2,
          filter: -2400,
          volume: 0.95,
        },
        0,
        0.92,
      ),
      z(
        {
          freq: 415.3,
          attack: 0.03,
          sustain: 0.4,
          release: 0.24,
          shape: 5,
          slide: -1.1,
          filter: -1900,
          volume: 0.78,
        },
        0.04,
        0.72,
      ),
      z({ freq: 36.7, attack: 0.14, sustain: 0.68, release: 0.95, shape: 0, slide: -0.45, volume: 1 }, 0, 1),
      n({ color: 'brown', dur: 1.65, attack: 0.12, release: 1.45, filter: lp(320), sweep: 0.35 }, 0, 0.98),
      n(
        { color: 'pink', dur: 0.9, attack: 0.02, release: 0.8, filter: bp(1400, 3.5), tremolo: 14 },
        0.02,
        0.5,
      ),
    ],
    gain: 1.2,
    pitchVar: 0,
    reverb: 0.85,
    delay: 0.65,
    maxPerFrame: 1,
    minGapTicks: 45,
  },
} satisfies Record<string, SectorSoundDef>;
