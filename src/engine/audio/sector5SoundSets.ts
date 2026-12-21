/**
 * Procedural sound sets for Sector V (Signal Collapse & Finale): three enemies, three Zone Bosses,
 * the Masked Wraith and the Pale Sovereign (the finale chassis, live id `wet_room_interlocutor`).
 * Palette: bit-crushed ticks, gimbal bearings, torn space, and a sub-bass floor that keeps sinking.
 * Pure data, merged into `SOUNDS` / `EVENT_SOUNDS`.
 */
import {
  bossEvents,
  bp,
  enemyEvents,
  fromTuple,
  hp,
  lp,
  n,
  type SectorSoundDef,
  type ZzfxDesignTuple,
  z,
} from './soundSetKit';

/** Signature cues, as specified in `openspec/changes/sectors4-5-enemy-sound-sets/design.md`. */
export const SECTOR5_DESIGN_ZZFX_TUPLES = {
  weaver_blink: [1.2, 0.15, 1200, 0.05, 0.08, 0.2, 2, 4],
  arbiter_barrage: [1.6, 0.3, 540, 0.1, 0.15, 0.3, 1, 2],
  hound_pounce: [1.4, 0.25, 320, 0.1, 0.12, 0.25, 2, 2.5],
  wraith_phase: [2.2, 0.5, 300, 0.3, 0.3, 0.5, 3, 2],
  sovereign_collapse: [3, 1, 50, 0.8, 0.8, 1, 5, 4],
} as const satisfies Record<string, ZzfxDesignTuple>;

const T = SECTOR5_DESIGN_ZZFX_TUPLES;

export const SECTOR5_ENEMY_IDS = ['synaptic_weaver', 'astrolabe_arbiter', 'void_fracture_hound'] as const;
export const SECTOR5_ZONE_BOSS_IDS = ['splintered_weaver', 'celestial_parallax', 'cortex_node_zero'] as const;
export const SECTOR5_CAPSTONE_BOSS_ID = 'masked_wraith' as const;
/** The finale boss answers to its chassis id and to its live simulation id. */
export const SECTOR5_FINALE_BOSS_IDS = ['pale_sovereign', 'wet_room_interlocutor'] as const;
export const SECTOR5_ALL_BOSS_IDS = [
  ...SECTOR5_ZONE_BOSS_IDS,
  SECTOR5_CAPSTONE_BOSS_ID,
  ...SECTOR5_FINALE_BOSS_IDS,
] as const;

export const SECTOR5_PHASE_MIN_GAP_TICKS = 60;
/** The terminal countdown lasts 300 steps; its cue must not restart inside it. */
export const SOVEREIGN_COLLAPSE_MIN_GAP_TICKS = 300;

export const SECTOR5_SOUNDS: Record<string, SectorSoundDef> = {
  // --- Synaptic Weaver: telemetry ticks that lose their place -------------------------------------
  weaver_aggro: {
    layers: [
      z({ freq: 860, sustain: 0.16, release: 0.12, shape: 2, bitCrush: 0.03, repeatTime: 0.045, slide: 8 }),
      n('white', 0.2, bp(4800, 6), { attack: 0.08, gain: 0.25 }),
    ],
    gain: 0.28,
    pitchVar: 0.1,
    reverb: 0.35,
    delay: 0.3,
    maxPerFrame: 2,
    maxDist: 28,
  },
  weaver_telegraph: {
    layers: [
      z({ freq: 430, attack: 0.05, sustain: 0.4, release: 0.08, shape: 2, repeatTime: 0.06, slide: 5 }),
      z({ freq: 1300, attack: 0.2, sustain: 0.2, release: 0.1, shape: 0, slide: 1 }, 0.05, 0.3),
    ],
    gain: 0.3,
    pitchVar: 0.05,
    reverb: 0.3,
    delay: 0.25,
    maxPerFrame: 2,
    maxDist: 30,
  },
  weaver_attack: {
    layers: [
      z({ freq: 1050, sustain: 0.05, release: 0.18, shape: 2, bitCrush: 0.02, slide: -11 }),
      n('white', 0.08, bp(5200, 4), { gain: 0.4 }),
    ],
    gain: 0.3,
    pitchVar: 0.1,
    reverb: 0.3,
    delay: 0.3,
    maxPerFrame: 3,
    maxDist: 30,
  },
  weaver_blink: {
    layers: [
      n('white', 0.05, hp(6000, 2), { gain: 0.8 }),
      z(fromTuple(T.weaver_blink, { slide: -16, bitCrush: 0.02 }), 0.02),
      z({ freq: 380, sustain: 0.02, release: 0.14, shape: 0, slide: 12 }, 0.2, 0.55),
    ],
    gain: 0.3,
    pitchVar: 0.08,
    reverb: 0.4,
    delay: 0.4,
    maxPerFrame: 3,
    maxDist: 30,
  },
  weaver_tether: {
    layers: [
      z({ freq: 210, attack: 0.08, sustain: 0.4, release: 0.2, shape: 2, tremolo: 0.6, modulation: 9 }),
      n('white', 0.6, bp(3600, 9), { attack: 0.1, tremolo: 26, gain: 0.3 }),
    ],
    gain: 0.26,
    pitchVar: 0.04,
    reverb: 0.35,
    delay: 0.3,
    maxPerFrame: 2,
    minGapTicks: 40,
    maxDist: 26,
  },
  weaver_hurt: {
    layers: [z({ freq: 740, sustain: 0.02, release: 0.1, shape: 2, bitCrush: 0.05, slide: -9 })],
    gain: 0.26,
    pitchVar: 0.14,
    reverb: 0.2,
    delay: 0.15,
    maxPerFrame: 4,
    maxDist: 24,
  },
  weaver_move: {
    layers: [z({ freq: 1500, sustain: 0.01, release: 0.03, shape: 2, bitCrush: 0.04 })],
    gain: 0.08,
    pitchVar: 0.2,
    reverb: 0.15,
    delay: 0.2,
    maxPerFrame: 2,
    maxDist: 16,
  },
  weaver_death: {
    layers: [
      z({ freq: 900, sustain: 0.14, release: 0.5, shape: 2, bitCrush: 0.08, slide: -4, repeatTime: 0.09 }),
      n('white', 0.4, bp(3000, 3), { at: 0.12, sweep: 0.4, gain: 0.4 }),
    ],
    gain: 0.38,
    pitchVar: 0.08,
    reverb: 0.45,
    delay: 0.4,
    maxPerFrame: 3,
    maxDist: 30,
  },

  // --- Astrolabe Arbiter: heavy rings on dry bearings ---------------------------------------------
  arbiter_aggro: {
    layers: [
      z({ freq: 150, attack: 0.12, sustain: 0.24, release: 0.3, shape: 1, slide: 0.9, tremolo: 0.3 }),
      z({ freq: 1180, release: 0.5, shape: 0 }, 0.3, 0.3),
    ],
    gain: 0.34,
    pitchVar: 0.05,
    reverb: 0.5,
    delay: 0.2,
    maxPerFrame: 2,
    maxDist: 32,
  },
  arbiter_telegraph: {
    layers: [
      z({ freq: 120, attack: 0.2, sustain: 0.36, release: 0.1, shape: 1, slide: 1.8, repeatTime: 0.16 }),
      n('pink', 0.62, bp(1200, 4), { attack: 0.5, sweep: 1.7, gain: 0.4 }),
    ],
    gain: 0.36,
    pitchVar: 0.03,
    reverb: 0.45,
    delay: 0.15,
    maxPerFrame: 2,
    maxDist: 32,
  },
  arbiter_attack: {
    layers: [
      z({ freq: 300, sustain: 0.06, release: 0.26, shape: 1, slide: -2.4 }),
      z({ freq: 1420, release: 0.34, shape: 0 }, 0.01, 0.35),
    ],
    gain: 0.35,
    pitchVar: 0.06,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 2,
    maxDist: 32,
  },
  arbiter_barrage: {
    layers: [
      z(fromTuple(T.arbiter_barrage, { repeatTime: 0.07, slide: -3 })),
      n('pink', 0.5, bp(1600, 3), { tremolo: 15, sweep: 0.7, gain: 0.5 }),
    ],
    gain: 0.35,
    pitchVar: 0.05,
    reverb: 0.42,
    delay: 0.2,
    maxPerFrame: 2,
    maxDist: 34,
  },
  arbiter_shield: {
    layers: [
      z({ freq: 1560, release: 0.6, shape: 0 }),
      z({ freq: 1587, release: 0.55, shape: 0 }, 0, 0.7),
      n('white', 0.05, bp(4000, 3), { gain: 0.4 }),
    ],
    gain: 0.3,
    pitchVar: 0.08,
    reverb: 0.5,
    delay: 0.2,
    maxPerFrame: 2,
    maxDist: 30,
  },
  arbiter_hurt: {
    layers: [
      z({ freq: 880, release: 0.22, shape: 0, slide: -0.6 }),
      n('white', 0.05, bp(2400, 3), { gain: 0.6 }),
    ],
    gain: 0.28,
    pitchVar: 0.1,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 3,
    maxDist: 26,
  },
  arbiter_move: {
    layers: [n('pink', 0.24, bp(520, 5), { attack: 0.08, tremolo: 9 })],
    gain: 0.12,
    pitchVar: 0.08,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 2,
    maxDist: 20,
  },
  arbiter_death: {
    layers: [
      z({ freq: 420, sustain: 0.2, release: 0.9, shape: 1, slide: -0.9, repeatTime: 0.21 }),
      z({ freq: 1180, release: 0.8, shape: 0, slide: -0.4 }, 0.3, 0.4),
      n('brown', 0.6, lp(420), { at: 0.5, gain: 0.8 }),
    ],
    gain: 0.45,
    pitchVar: 0.04,
    reverb: 0.55,
    delay: 0.25,
    maxPerFrame: 2,
    maxDist: 34,
  },

  // --- Void Fracture Hound: a yelp with a piece missing -------------------------------------------
  hound_aggro: {
    layers: [
      z({ freq: 210, attack: 0.03, sustain: 0.12, release: 0.2, shape: 2, slide: 3, bitCrush: 0.02 }),
      n('pink', 0.3, bp(700, 3), { attack: 0.06, tremolo: 22, gain: 0.5 }),
    ],
    gain: 0.34,
    pitchVar: 0.1,
    reverb: 0.35,
    delay: 0.2,
    maxPerFrame: 3,
    maxDist: 30,
  },
  hound_telegraph: {
    layers: [
      n('pink', 0.3, bp(480, 4), { attack: 0.2, tremolo: 30, sweep: 1.6 }),
      z({ freq: 160, attack: 0.1, sustain: 0.1, release: 0.06, shape: 2, slide: 4 }, 0.04, 0.6),
    ],
    gain: 0.34,
    pitchVar: 0.06,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 3,
    maxDist: 30,
  },
  hound_attack: {
    layers: [
      n('white', 0.1, bp(1800, 2), { sweep: 0.5 }),
      z({ freq: 260, sustain: 0.04, release: 0.14, shape: 2, slide: -4 }, 0.01, 0.8),
    ],
    gain: 0.36,
    pitchVar: 0.1,
    reverb: 0.22,
    delay: 0.1,
    maxPerFrame: 3,
    maxDist: 28,
  },
  hound_pounce: {
    layers: [
      z(fromTuple(T.hound_pounce, { slide: 5, bitCrush: 0.02 })),
      n('white', 0.24, bp(1300, 1.4), { at: 0.1, attack: 0.05, sweep: 2, gain: 0.55 }),
      n('brown', 0.26, lp(380), { at: 0.34, gain: 0.8 }),
    ],
    gain: 0.4,
    pitchVar: 0.08,
    reverb: 0.32,
    delay: 0.2,
    maxPerFrame: 3,
    maxDist: 32,
  },
  hound_distortion: {
    layers: [
      z({ freq: 58, attack: 0.05, sustain: 0.4, release: 0.7, shape: 0, slide: -0.2, tremolo: 0.35 }),
      n('pink', 1, bp(900, 6), { attack: 0.1, sweep: 0.35, gain: 0.35 }),
    ],
    gain: 0.36,
    pitchVar: 0.03,
    reverb: 0.6,
    delay: 0.3,
    maxPerFrame: 1,
    minGapTicks: 30,
    maxDist: 30,
  },
  hound_hurt: {
    layers: [z({ freq: 420, sustain: 0.03, release: 0.12, shape: 2, slide: -6, bitCrush: 0.03 })],
    gain: 0.3,
    pitchVar: 0.14,
    reverb: 0.18,
    delay: 0.1,
    maxPerFrame: 4,
    maxDist: 26,
  },
  hound_move: {
    layers: [n('brown', 0.07, bp(420, 1.4)), n('white', 0.03, bp(3400, 4), { at: 0.02, gain: 0.3 })],
    gain: 0.12,
    pitchVar: 0.16,
    reverb: 0.12,
    delay: 0,
    maxPerFrame: 3,
    maxDist: 18,
  },
  hound_death: {
    layers: [
      z({ freq: 360, sustain: 0.1, release: 0.4, shape: 2, slide: -3, bitCrush: 0.05 }),
      n('pink', 0.5, bp(1500, 2), { at: 0.14, sweep: 0.3, tremolo: 18, gain: 0.6 }),
    ],
    gain: 0.42,
    pitchVar: 0.08,
    reverb: 0.4,
    delay: 0.25,
    maxPerFrame: 3,
    maxDist: 30,
  },

  // --- Zone Boss, Splintered Web: Splintered Weaver. Cables under load ---------------------------------
  splinter_telegraph: {
    layers: [
      n('pink', 0.8, bp(620, 9), { attack: 0.6, sweep: 1.9 }),
      z({ freq: 240, attack: 0.4, sustain: 0.3, release: 0.08, shape: 2, slide: 1.4, tremolo: 0.4 }, 0, 0.5),
    ],
    gain: 0.45,
    pitchVar: 0.02,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 1,
  },
  splinter_attack: {
    layers: [
      n('white', 0.05, bp(3000, 3)),
      z({ freq: 190, sustain: 0.06, release: 0.5, shape: 2, slide: -1.6, tremolo: 0.3 }, 0.01, 0.8),
      n('white', 0.3, bp(2200, 6), { at: 0.05, sweep: 0.5, gain: 0.4 }),
    ],
    gain: 0.5,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.25,
    maxPerFrame: 1,
  },
  splinter_phase: {
    layers: [
      n('white', 0.05, bp(2800, 3)),
      n('white', 0.05, bp(2400, 3), { at: 0.16 }),
      n('white', 0.06, bp(1900, 3), { at: 0.27 }),
      z({ freq: 82, attack: 0.04, sustain: 0.5, release: 0.9, shape: 2, slide: -0.4 }, 0.3, 0.9),
    ],
    gain: 0.55,
    pitchVar: 0.02,
    reverb: 0.55,
    delay: 0.35,
    maxPerFrame: 1,
    minGapTicks: SECTOR5_PHASE_MIN_GAP_TICKS,
  },
  splinter_death: {
    layers: [
      n('white', 0.08, bp(2600, 2)),
      z({ freq: 210, sustain: 0.3, release: 1.2, shape: 2, slide: -0.9, repeatTime: 0.18 }, 0.08, 0.8),
      n('brown', 1.2, lp(380), { at: 0.5 }),
    ],
    gain: 0.6,
    pitchVar: 0,
    reverb: 0.6,
    delay: 0.35,
    maxPerFrame: 1,
  },

  // --- Zone Boss, Astrolabe Abyss: Celestial Parallax. Two rings, never quite in step ------------------
  parallax_telegraph: {
    layers: [
      z({ freq: 220, attack: 0.3, sustain: 0.4, release: 0.2, shape: 0, slide: 0.5 }),
      z({ freq: 227, attack: 0.3, sustain: 0.4, release: 0.2, shape: 0, slide: 0.42 }, 0.03, 0.9),
    ],
    gain: 0.42,
    pitchVar: 0.01,
    reverb: 0.6,
    delay: 0.2,
    maxPerFrame: 1,
  },
  parallax_attack: {
    layers: [
      z({ freq: 130, sustain: 0.1, release: 0.6, shape: 1, slide: -0.6 }),
      z({ freq: 980, release: 0.7, shape: 0, slide: -0.2 }, 0.04, 0.4),
      n('pink', 0.3, bp(1400, 2), { sweep: 0.5, gain: 0.5 }),
    ],
    gain: 0.5,
    pitchVar: 0.03,
    reverb: 0.55,
    delay: 0.3,
    maxPerFrame: 1,
  },
  parallax_phase: {
    layers: [
      z({ freq: 74, attack: 0.1, sustain: 0.7, release: 1, shape: 0, slide: 0.35 }),
      z({ freq: 78, attack: 0.1, sustain: 0.7, release: 1, shape: 0, slide: 0.3 }, 0.05, 0.9),
      n('pink', 1, bp(2200, 5), { attack: 0.5, sweep: 1.5, gain: 0.35 }),
    ],
    gain: 0.55,
    pitchVar: 0.01,
    reverb: 0.7,
    delay: 0.3,
    maxPerFrame: 1,
    minGapTicks: SECTOR5_PHASE_MIN_GAP_TICKS,
  },
  parallax_death: {
    layers: [
      z({ freq: 260, sustain: 0.4, release: 1.5, shape: 0, slide: -0.5 }),
      z({ freq: 271, sustain: 0.4, release: 1.5, shape: 0, slide: -0.62 }, 0.04, 0.9),
      n('brown', 1.2, lp(300), { at: 0.7, gain: 0.9 }),
    ],
    gain: 0.6,
    pitchVar: 0,
    reverb: 0.75,
    delay: 0.35,
    maxPerFrame: 1,
  },

  // --- Zone Boss, Synaptic Cortex: Cortex Node Zero. A relay hall thinking out loud --------------------
  cortex_telegraph: {
    layers: [
      z({ freq: 360, attack: 0.1, sustain: 0.6, release: 0.08, shape: 2, repeatTime: 0.05, slide: 3 }),
      n('white', 0.75, bp(4200, 5), { attack: 0.6, tremolo: 36, gain: 0.35 }),
    ],
    gain: 0.42,
    pitchVar: 0.02,
    reverb: 0.35,
    delay: 0.3,
    maxPerFrame: 1,
  },
  cortex_attack: {
    layers: [
      n('white', 0.26, hp(2800, 1.6), { tremolo: 48 }),
      z({ freq: 92, sustain: 0.1, release: 0.44, shape: 2, slide: -0.7 }, 0, 0.9),
    ],
    gain: 0.5,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.3,
    maxPerFrame: 1,
  },
  cortex_phase: {
    layers: [
      z({ freq: 500, sustain: 0.6, release: 0.4, shape: 2, repeatTime: 0.08, slide: -4, bitCrush: 0.05 }),
      z({ freq: 56, attack: 0.2, sustain: 0.6, release: 0.9, shape: 0, slide: 0.3 }, 0.2, 1),
    ],
    gain: 0.55,
    pitchVar: 0.02,
    reverb: 0.55,
    delay: 0.4,
    maxPerFrame: 1,
    minGapTicks: SECTOR5_PHASE_MIN_GAP_TICKS,
  },
  cortex_death: {
    layers: [
      z({ freq: 620, sustain: 0.5, release: 1, shape: 2, repeatTime: 0.11, slide: -5, bitCrush: 0.1 }),
      n('white', 0.6, hp(3000, 1.2), { tremolo: 30, sweep: 0.4, gain: 0.5 }),
      z({ freq: 48, sustain: 0.4, release: 1.2, shape: 0, slide: -0.2 }, 0.6, 1),
    ],
    gain: 0.6,
    pitchVar: 0,
    reverb: 0.6,
    delay: 0.4,
    maxPerFrame: 1,
  },

  // --- Masked Wraith: four arms, four rhythms, one of them late ----------------------------------------
  wraith_telegraph: {
    layers: [
      z(
        { freq: 280, attack: 0.08, sustain: 0.4, release: 0.1, shape: 3, repeatTime: 0.07, slide: 2 },
        0,
        0.7,
      ),
      z(
        { freq: 410, attack: 0.08, sustain: 0.3, release: 0.1, shape: 2, repeatTime: 0.11, slide: 2 },
        0.1,
        0.5,
      ),
      n('pink', 0.6, bp(1000, 4), { attack: 0.5, sweep: 1.6, gain: 0.4 }),
    ],
    gain: 0.48,
    pitchVar: 0.02,
    reverb: 0.4,
    delay: 0.3,
    maxPerFrame: 1,
  },
  wraith_attack: {
    layers: [
      n('white', 0.08, bp(2600, 2)),
      n('white', 0.08, bp(2100, 2), { at: 0.09, gain: 0.8 }),
      n('white', 0.08, bp(2900, 2), { at: 0.17, gain: 0.8 }),
      z({ freq: 120, sustain: 0.08, release: 0.44, shape: 2, slide: -1, bitCrush: 0.03 }, 0.3, 0.9),
    ],
    gain: 0.52,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.3,
    maxPerFrame: 1,
  },
  wraith_phase: {
    layers: [
      z(fromTuple(T.wraith_phase, { bitCrush: 0.06, repeatTime: 0.13, slide: -1 })),
      z({ freq: 64, attack: 0.2, sustain: 0.5, release: 1, shape: 0, slide: 0.2 }, 0.25, 0.9),
    ],
    gain: 0.55,
    pitchVar: 0.02,
    reverb: 0.6,
    delay: 0.45,
    maxPerFrame: 1,
    minGapTicks: SECTOR5_PHASE_MIN_GAP_TICKS,
  },
  wraith_death: {
    layers: [
      z({ freq: 340, sustain: 0.4, release: 1.3, shape: 3, repeatTime: 0.17, slide: -1.4, bitCrush: 0.08 }),
      n('pink', 1.4, bp(900, 2), { at: 0.2, sweep: 0.3, gain: 0.5 }),
      n('brown', 1, lp(340), { at: 0.7, gain: 0.9 }),
    ],
    gain: 0.65,
    pitchVar: 0,
    reverb: 0.65,
    delay: 0.45,
    maxPerFrame: 1,
  },

  // --- Pale Sovereign: porcelain, floodwater, and a floor that gives way -------------------------------
  sovereign_telegraph: {
    layers: [
      z({ freq: 110, attack: 0.5, sustain: 0.4, release: 0.2, shape: 0, slide: 0.4 }),
      z({ freq: 1320, attack: 0.6, sustain: 0.2, release: 0.3, shape: 0 }, 0.1, 0.25),
      n('brown', 1, lp(300), { attack: 0.8, gain: 0.5 }),
    ],
    gain: 0.5,
    pitchVar: 0.01,
    reverb: 0.7,
    delay: 0.2,
    maxPerFrame: 1,
  },
  sovereign_attack: {
    layers: [
      n('white', 0.06, bp(2400, 3)),
      z({ freq: 58, sustain: 0.2, release: 0.8, shape: 0, slide: -0.4 }),
      n('pink', 0.8, bp(800, 1), { at: 0.06, sweep: 0.4, gain: 0.7 }),
    ],
    gain: 0.6,
    pitchVar: 0.03,
    reverb: 0.65,
    delay: 0.25,
    maxPerFrame: 1,
  },
  sovereign_phase: {
    layers: [
      z({ freq: 1040, release: 1.4, shape: 0 }, 0, 0.4),
      z({ freq: 1047, release: 1.4, shape: 0 }, 0.02, 0.35),
      z({ freq: 44, attack: 0.1, sustain: 0.8, release: 1.2, shape: 0, slide: 0.15 }, 0.1, 1),
      n('pink', 1.6, bp(700, 1.2), { attack: 0.4, sweep: 1.8, at: 0.2, gain: 0.5 }),
    ],
    gain: 0.65,
    pitchVar: 0.01,
    reverb: 0.8,
    delay: 0.3,
    maxPerFrame: 1,
    minGapTicks: SECTOR5_PHASE_MIN_GAP_TICKS,
  },
  sovereign_collapse: {
    layers: [
      z(fromTuple(T.sovereign_collapse, { slide: -0.1, tremolo: 0.3 }), 0, 0.5),
      z({ freq: 38, attack: 0.8, sustain: 1.2, release: 1.4, shape: 0, slide: 0.12 }, 0, 1),
      n('brown', 3, lp(260), { attack: 2, sweep: 2.4, gain: 0.8 }),
      n('white', 2.4, bp(3200, 8), { attack: 2, at: 0.5, sweep: 1.7, gain: 0.25 }),
    ],
    gain: 0.7,
    pitchVar: 0,
    reverb: 0.8,
    delay: 0.35,
    maxPerFrame: 1,
    minGapTicks: SOVEREIGN_COLLAPSE_MIN_GAP_TICKS,
  },
  sovereign_death: {
    layers: [
      n('white', 0.14, bp(1500, 2)),
      z({ freq: 36, sustain: 0.6, release: 2, shape: 0, slide: -0.05 }, 0.05, 1),
      n('pink', 2.6, lp(900), { at: 0.2, sweep: 0.2, gain: 0.7 }),
    ],
    gain: 0.75,
    pitchVar: 0,
    reverb: 0.85,
    delay: 0.3,
    maxPerFrame: 1,
  },
};

const set = (p: string) =>
  ({
    aggro: `${p}_aggro`,
    telegraph: `${p}_telegraph`,
    attack: `${p}_attack`,
    hurt: `${p}_hurt`,
    move: `${p}_move`,
    death: `${p}_death`,
  }) as const;
const bossSet = (p: string) =>
  ({
    telegraph: `${p}_telegraph`,
    attack: `${p}_attack`,
    phase: `${p}_phase`,
    death: `${p}_death`,
  }) as const;

export const SECTOR5_EVENT_SOUNDS: Record<string, string> = {
  ...enemyEvents('synaptic_weaver', set('weaver')),
  ...enemyEvents('astrolabe_arbiter', set('arbiter')),
  ...enemyEvents('void_fracture_hound', set('hound')),

  'enemy_ability:synaptic_weaver:blink': 'weaver_blink',
  'enemy_ability:synaptic_weaver:tether': 'weaver_tether',
  'enemy_ability:astrolabe_arbiter:barrage': 'arbiter_barrage',
  'enemy_ability:astrolabe_arbiter:shield': 'arbiter_shield',
  'enemy_ability:void_fracture_hound:pounce': 'hound_pounce',
  'enemy_ability:void_fracture_hound:distortion': 'hound_distortion',

  ...bossEvents('splintered_weaver', bossSet('splinter')),
  ...bossEvents('celestial_parallax', bossSet('parallax')),
  ...bossEvents('cortex_node_zero', bossSet('cortex')),
  ...bossEvents(SECTOR5_CAPSTONE_BOSS_ID, bossSet('wraith')),
  ...Object.assign({}, ...SECTOR5_FINALE_BOSS_IDS.map((id) => bossEvents(id, bossSet('sovereign')))),
  // Terminal singularity countdown (finale phase 3).
  'enemy_ability:pale_sovereign:singularity_core_overload': 'sovereign_collapse',
  'enemy_ability:wet_room_interlocutor:singularity_core_overload': 'sovereign_collapse',
};
