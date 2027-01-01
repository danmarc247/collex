import {
  bp,
  hp,
  lp,
  noiseLayer as n,
  type SectorSoundDef,
  type ZzfxSpecPart as ZzfxSpecLocal,
  z,
} from './soundSetKit';
/** 8-slot ZzFX design tuple: [volume, freq, attack, sustain, release, waveShape, pitchBend, freqVar]. */
export type Sector2ZzfxDesignTuple = readonly [
  volume: number,
  freq: number,
  attack: number,
  sustain: number,
  release: number,
  shape: number,
  slide: number,
  pitchVar: number,
];

export const SECTOR2_DESIGN_ZZFX_TUPLES = {
  aggro_foundry_smelter: [0.3, 120, 0.05, 0.4, 0.3, 1, 0, 0.1],
  attack_foundry_smelter: [0.6, 80, 0.02, 0.2, 0.4, 3, -0.2, 0.2],
  telegraph_ferrofluid_hound: [0.25, 440, 0.01, 0.1, 0.15, 0, 0.3, 0.05],
  attack_ferrofluid_hound: [0.5, 320, 0.01, 0.15, 0.2, 1, 0.1, 0.1],
  attack_sodium_arc_drone: [0.45, 1200, 0.005, 0.08, 0.1, 3, 0.5, 0.3],
  attack_slag_brute: [0.8, 55, 0.05, 0.3, 0.6, 2, -0.4, 0.05],
  phase_cobalt_leviathan: [1.0, 40, 0.1, 1.2, 1.5, 2, -0.6, 0.02],
} as const satisfies Record<string, Sector2ZzfxDesignTuple>;

export function fromDesignTuple(
  tuple: Sector2ZzfxDesignTuple,
  extra: Omit<ZzfxSpecLocal, 'volume' | 'freq' | 'attack' | 'sustain' | 'release' | 'shape' | 'slide'> = {},
): ZzfxSpecLocal {
  const [volume, freq, attack, sustain, release, shape, slide] = tuple;
  return { volume, freq, attack, sustain, release, shape, slide, ...extra };
}

export const SECTOR2_ENEMY_LAYERS: Record<string, SectorSoundDef> = {
  // --- Foundry Smelter (furnace roar + heavy thermal sizzle) ----------------------------------
  aggro_foundry_smelter: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.aggro_foundry_smelter, { filter: -750 })),
      n(
        { color: 'pink', dur: 0.45, attack: 0.05, release: 0.35, filter: bp(680, 2.2), sweep: 1.8 },
        0.02,
        0.65,
      ),
    ],
    gain: 0.4,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.aggro_foundry_smelter[7],
    reverb: 0.32,
    delay: 0.12,
    maxPerFrame: 3,
  },
  telegraph_foundry_smelter: {
    layers: [
      z({
        freq: 145,
        attack: 0.28,
        sustain: 0.1,
        release: 0.08,
        shape: 2,
        slide: 4,
        filter: -1100,
        volume: 0.7,
      }),
      n({ color: 'pink', dur: 0.42, attack: 0.32, release: 0.08, filter: bp(920, 2.8), sweep: 2.2 }, 0, 0.55),
    ],
    gain: 0.35,
    pitchVar: 0.05,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 3,
  },
  attack_foundry_smelter: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_foundry_smelter, { filter: -980 })),
      n({ color: 'white', dur: 0.36, attack: 0.01, release: 0.32, filter: hp(2600), tremolo: 34 }, 0.01, 0.7),
      n({ color: 'brown', dur: 0.4, attack: 0.005, release: 0.38, filter: lp(480) }, 0, 0.75),
    ],
    gain: 0.7,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_foundry_smelter[7],
    reverb: 0.38,
    delay: 0.18,
    maxPerFrame: 2,
  },
  hurt_foundry_smelter: {
    layers: [
      z({ freq: 210, release: 0.14, shape: 2, slide: -6, modulation: 1.6, filter: -1200, volume: 0.75 }),
      n(
        { color: 'pink', dur: 0.18, attack: 0.002, release: 0.16, filter: bp(1400, 3.2), sweep: 0.6 },
        0,
        0.6,
      ),
    ],
    gain: 0.45,
    pitchVar: 0.07,
    reverb: 0.25,
    delay: 0.08,
    maxPerFrame: 3,
  },
  move_foundry_smelter: {
    layers: [
      z({ freq: 72, release: 0.09, shape: 1, slide: -1.5, volume: 0.65 }),
      n({ color: 'brown', dur: 0.11, attack: 0.003, release: 0.1, filter: lp(380) }, 0, 0.75),
    ],
    gain: 0.22,
    pitchVar: 0.08,
    reverb: 0.18,
    delay: 0,
    maxPerFrame: 3,
    minGapTicks: 8,
    maxDist: 18,
  },
  death_foundry_smelter: {
    layers: [
      z({ freq: 92, sustain: 0.14, release: 0.42, shape: 2, slide: -3, filter: -700, volume: 0.9 }),
      n({ color: 'brown', dur: 0.55, attack: 0.004, release: 0.5, filter: lp(600), sweep: 0.35 }, 0, 0.85),
      n(
        { color: 'white', dur: 0.38, attack: 0.01, release: 0.34, filter: hp(3200), tremolo: 28 },
        0.06,
        0.55,
      ),
    ],
    gain: 0.9,
    pitchVar: 0.06,
    reverb: 0.45,
    delay: 0.25,
    maxPerFrame: 3,
  },

  // --- Ferrofluid Hound (viscous fluid squelch + rapid metallic pitter-patter) ----------------
  aggro_ferrofluid_hound: {
    layers: [
      z({ freq: 520, attack: 0.01, sustain: 0.06, release: 0.14, shape: 1, slide: 14, volume: 0.8 }),
      n(
        { color: 'pink', dur: 0.16, attack: 0.008, release: 0.14, filter: bp(1900, 3.2), sweep: 1.6 },
        0.01,
        0.55,
      ),
    ],
    gain: 0.35,
    pitchVar: 0.06,
    reverb: 0.22,
    delay: 0.06,
    maxPerFrame: 3,
  },
  telegraph_ferrofluid_hound: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.telegraph_ferrofluid_hound)),
      n({ color: 'pink', dur: 0.18, attack: 0.1, release: 0.07, filter: bp(1500, 2.8), sweep: 1.5 }, 0, 0.45),
    ],
    gain: 0.3,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.telegraph_ferrofluid_hound[7],
    reverb: 0.22,
    delay: 0.05,
    maxPerFrame: 4,
  },
  attack_ferrofluid_hound: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_ferrofluid_hound)),
      n(
        { color: 'pink', dur: 0.18, attack: 0.003, release: 0.16, filter: bp(1250, 2.4), sweep: 0.55 },
        0,
        0.65,
      ),
    ],
    gain: 0.6,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_ferrofluid_hound[7],
    reverb: 0.24,
    delay: 0.08,
    maxPerFrame: 3,
  },
  hurt_ferrofluid_hound: {
    layers: [
      z({ freq: 880, release: 0.08, shape: 1, slide: -28, volume: 0.78 }),
      n({ color: 'pink', dur: 0.09, attack: 0.002, release: 0.08, filter: bp(2200, 2.6) }, 0, 0.55),
    ],
    gain: 0.4,
    pitchVar: 0.09,
    reverb: 0.2,
    delay: 0.04,
    maxPerFrame: 3,
  },
  move_ferrofluid_hound: {
    layers: [
      z({ freq: 240, release: 0.045, shape: 1, slide: -4, volume: 0.5 }),
      n({ color: 'pink', dur: 0.055, attack: 0.001, release: 0.05, filter: bp(1450, 2.2) }, 0, 0.6),
    ],
    gain: 0.18,
    pitchVar: 0.12,
    reverb: 0.12,
    delay: 0,
    maxPerFrame: 4,
    minGapTicks: 4,
    maxDist: 14,
  },
  death_ferrofluid_hound: {
    layers: [
      z({ freq: 480, release: 0.18, shape: 1, slide: -22, volume: 0.8 }),
      n(
        { color: 'pink', dur: 0.24, attack: 0.002, release: 0.22, filter: bp(1100, 1.8), sweep: 0.4 },
        0,
        0.75,
      ),
    ],
    gain: 0.8,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0.14,
    maxPerFrame: 4,
  },

  // --- Sodium-Arc Drone (electric arc crackle + high-frequency whine) -------------------------
  aggro_sodium_arc_drone: {
    layers: [
      z({
        freq: 980,
        attack: 0.02,
        sustain: 0.08,
        release: 0.12,
        shape: 3,
        slide: 8,
        tremolo: 0.35,
        repeatTime: 0.03,
        volume: 0.7,
      }),
      n({ color: 'white', dur: 0.18, attack: 0.01, release: 0.15, filter: hp(3600), tremolo: 36 }, 0, 0.45),
    ],
    gain: 0.32,
    pitchVar: 0.04,
    reverb: 0.28,
    delay: 0.14,
    maxPerFrame: 3,
  },
  telegraph_sodium_arc_drone: {
    layers: [
      z({
        freq: 1050,
        attack: 0.16,
        release: 0.04,
        shape: 3,
        slide: 18,
        tremolo: 0.4,
        repeatTime: 0.025,
        volume: 0.65,
      }),
      n({ color: 'white', dur: 0.2, attack: 0.14, release: 0.05, filter: bp(3400, 3.8), sweep: 1.4 }, 0, 0.4),
    ],
    gain: 0.32,
    pitchVar: 0.03,
    reverb: 0.28,
    delay: 0.16,
    maxPerFrame: 4,
  },
  attack_sodium_arc_drone: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_sodium_arc_drone, { bitCrush: 0.2 })),
      n({ color: 'white', dur: 0.14, attack: 0.001, release: 0.12, filter: hp(4000), tremolo: 48 }, 0, 0.55),
    ],
    gain: 0.5,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_sodium_arc_drone[7],
    reverb: 0.3,
    delay: 0.18,
    maxPerFrame: 4,
  },
  hurt_sodium_arc_drone: {
    layers: [
      z({ freq: 1340, release: 0.09, shape: 5, slide: -35, bitCrush: 0.5, volume: 0.72 }),
      n(
        { color: 'white', dur: 0.12, attack: 0.001, release: 0.11, filter: bp(3200, 2.4), tremolo: 40 },
        0,
        0.55,
      ),
    ],
    gain: 0.38,
    pitchVar: 0.07,
    reverb: 0.26,
    delay: 0.12,
    maxPerFrame: 3,
  },
  move_sodium_arc_drone: {
    layers: [
      z({
        freq: 220,
        attack: 0.02,
        sustain: 0.1,
        release: 0.08,
        shape: 1,
        tremolo: 0.3,
        repeatTime: 0.035,
        filter: -950,
        volume: 0.55,
      }),
      n({ color: 'pink', dur: 0.18, attack: 0.02, release: 0.15, filter: bp(760, 2.6), tremolo: 24 }, 0, 0.4),
    ],
    gain: 0.2,
    pitchVar: 0.03,
    reverb: 0.15,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 18,
  },
  death_sodium_arc_drone: {
    layers: [
      z({ freq: 1750, release: 0.18, shape: 5, slide: -65, bitCrush: 0.45, volume: 0.85 }),
      n({ color: 'white', dur: 0.26, attack: 0.001, release: 0.24, filter: hp(3800), tremolo: 38 }, 0, 0.75),
    ],
    gain: 0.85,
    pitchVar: 0.06,
    reverb: 0.4,
    delay: 0.3,
    maxPerFrame: 3,
  },

  // --- Slag Brute (massive hydraulic impact + low-frequency structural groan) -------------------
  aggro_slag_brute: {
    layers: [
      z({
        freq: 58,
        attack: 0.05,
        sustain: 0.2,
        release: 0.3,
        shape: 2,
        slide: -0.9,
        filter: -380,
        volume: 0.9,
      }),
      n({ color: 'brown', dur: 0.4, attack: 0.02, release: 0.36, filter: lp(400) }, 0, 0.8),
    ],
    gain: 0.55,
    pitchVar: 0.03,
    reverb: 0.35,
    delay: 0.1,
    maxPerFrame: 2,
  },
  telegraph_slag_brute: {
    layers: [
      z({ freq: 86, attack: 0.3, release: 0.08, shape: 2, slide: 2.4, filter: -900, volume: 0.85 }),
      n({ color: 'pink', dur: 0.38, attack: 0.28, release: 0.08, filter: bp(1150, 3.5), sweep: 1.6 }, 0, 0.5),
    ],
    gain: 0.45,
    pitchVar: 0.03,
    reverb: 0.3,
    delay: 0.08,
    maxPerFrame: 2,
  },
  attack_slag_brute: {
    layers: [
      z(fromDesignTuple(SECTOR2_DESIGN_ZZFX_TUPLES.attack_slag_brute, { filter: -520 })),
      n({ color: 'brown', dur: 0.45, attack: 0.002, release: 0.42, filter: lp(420) }, 0, 0.9),
      n({ color: 'pink', dur: 0.18, attack: 0.002, release: 0.16, filter: bp(1200, 2.2) }, 0.01, 0.45),
    ],
    gain: 0.9,
    pitchVar: SECTOR2_DESIGN_ZZFX_TUPLES.attack_slag_brute[7],
    reverb: 0.42,
    delay: 0.16,
    maxPerFrame: 2,
  },
  hurt_slag_brute: {
    layers: [
      z({
        freq: 108,
        attack: 0.01,
        sustain: 0.08,
        release: 0.22,
        shape: 2,
        slide: -2.2,
        modulation: 1.8,
        filter: -850,
        volume: 0.85,
      }),
      n(
        { color: 'brown', dur: 0.22, attack: 0.004, release: 0.2, filter: bp(460, 2.8), sweep: 0.7 },
        0,
        0.65,
      ),
    ],
    gain: 0.55,
    pitchVar: 0.04,
    reverb: 0.3,
    delay: 0.08,
    maxPerFrame: 2,
  },
  move_slag_brute: {
    layers: [
      z({ freq: 58, release: 0.15, shape: 0, slide: -2.2, volume: 0.85 }),
      n({ color: 'brown', dur: 0.15, attack: 0.002, release: 0.14, filter: lp(300) }, 0, 0.8),
    ],
    gain: 0.35,
    pitchVar: 0.04,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 2,
    minGapTicks: 10,
    maxDist: 22,
  },
  death_slag_brute: {
    layers: [
      z({ freq: 48, sustain: 0.16, release: 0.52, shape: 0, slide: -1.4, volume: 0.95 }),
      n({ color: 'brown', dur: 0.55, attack: 0.003, release: 0.5, filter: lp(420) }, 0.04, 0.85),
      n(
        { color: 'white', dur: 0.34, attack: 0.004, release: 0.32, filter: bp(2200, 2.8), tremolo: 20 },
        0.02,
        0.55,
      ),
    ],
    gain: 0.95,
    pitchVar: 0.04,
    reverb: 0.48,
    delay: 0.25,
    maxPerFrame: 2,
  },
};
