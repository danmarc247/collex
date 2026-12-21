/**
 * Procedural sound sets for Sector IV (Blueprint & Bleached Space): four enemies, three Zone
 * Bosses and the Ink Colossus. Palette: dry servo ticks, paper, ice, wet ink and high voltage,
 * in a bright room with a short tail. Pure data, merged into `SOUNDS` / `EVENT_SOUNDS`.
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
export const SECTOR4_DESIGN_ZZFX_TUPLES = {
  drafting_aggro: [1.1, 0.1, 440, 0.05, 0.05, 0.2, 1, 2],
  drafting_attack: [1.8, 0.08, 880, 0.03, 0.08, 0.15, 2, 3],
  warden_telegraph: [0.9, 0.4, 120, 0.2, 0.2, 0.4, 0, 1],
  warden_pulse: [2.1, 0.6, 220, 0.3, 0.4, 0.6, 3, 2],
  vellum_ambush: [1.5, 0.2, 600, 0.1, 0.1, 0.3, 1, 1.5],
  auditor_drain: [0.8, 0.5, 180, 0.4, 0.3, 0.5, 0, 0.5],
  colossus_shock: [2.8, 0.8, 80, 0.5, 0.6, 0.8, 4, 3],
} as const satisfies Record<string, ZzfxDesignTuple>;

const T = SECTOR4_DESIGN_ZZFX_TUPLES;

export const SECTOR4_ENEMY_IDS = [
  'drafting_drone',
  'cryo_lock_warden',
  'vellum_phantom',
  'monochrome_auditor',
] as const;
export const SECTOR4_CAPSTONE_BOSS_ID = 'ink_colossus' as const;
export const SECTOR4_ZONE_BOSS_IDS = ['alabaster_coral', 'compass_vector', 'gold_veined_titan'] as const;
export const SECTOR4_ALL_BOSS_IDS = [SECTOR4_CAPSTONE_BOSS_ID, ...SECTOR4_ZONE_BOSS_IDS] as const;

/** 1 s at the 60 Hz step: a phase cue never stacks on itself. */
export const SECTOR4_PHASE_MIN_GAP_TICKS = 60;

export const SECTOR4_SOUNDS: Record<string, SectorSoundDef> = {
  // --- Drafting Drone: compass servo, pen-lift ticks, a dry three-line volley ---------------------
  drafting_aggro: {
    layers: [
      z(fromTuple(T.drafting_aggro, { slide: 6 })),
      n('white', 0.09, bp(5200, 4), { at: 0.06, gain: 0.35 }),
    ],
    gain: 0.3,
    pitchVar: 0.1,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 2,
    maxDist: 28,
  },
  drafting_telegraph: {
    layers: [
      z({ freq: 620, attack: 0.02, sustain: 0.3, release: 0.12, shape: 1, slide: 2.4, tremolo: 0.35 }),
      n('white', 0.04, bp(6400, 6), { at: 0.36, gain: 0.5 }),
    ],
    gain: 0.3,
    pitchVar: 0.04,
    reverb: 0.2,
    delay: 0.08,
    maxPerFrame: 2,
    maxDist: 30,
  },
  drafting_attack: {
    layers: [
      z(fromTuple(T.drafting_attack, { slide: -9 })),
      n('white', 0.06, hp(4200, 1.2), { gain: 0.5 }),
      n('white', 0.05, hp(4800, 1.2), { at: 0.07, gain: 0.4 }),
      n('white', 0.05, hp(5400, 1.2), { at: 0.14, gain: 0.32 }),
    ],
    gain: 0.35,
    pitchVar: 0.08,
    reverb: 0.22,
    delay: 0.1,
    maxPerFrame: 4,
    maxDist: 32,
  },
  drafting_hurt: {
    layers: [
      z({ freq: 980, sustain: 0.02, release: 0.09, shape: 2, slide: -14 }),
      n('white', 0.06, bp(3600, 3), { gain: 0.45 }),
    ],
    gain: 0.28,
    pitchVar: 0.12,
    reverb: 0.15,
    delay: 0.05,
    maxPerFrame: 4,
    maxDist: 24,
  },
  drafting_move: {
    layers: [z({ freq: 310, attack: 0.02, sustain: 0.06, release: 0.08, shape: 1, tremolo: 0.5 })],
    gain: 0.12,
    pitchVar: 0.1,
    reverb: 0.12,
    delay: 0,
    maxPerFrame: 2,
    maxDist: 18,
  },
  drafting_death: {
    layers: [
      z({ freq: 720, sustain: 0.08, release: 0.42, shape: 1, slide: -7, bitCrush: 0.02 }),
      n('white', 0.12, bp(2600, 2), { at: 0.18, gain: 0.5 }),
      n('pink', 0.22, bp(1400, 1.4), { at: 0.34, gain: 0.45, sweep: 0.5 }),
    ],
    gain: 0.4,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0.12,
    maxPerFrame: 3,
    maxDist: 30,
  },

  // --- Cryo-Lock Warden: slab weight below, crystal shiver above ----------------------------------
  warden_aggro: {
    layers: [
      z({ freq: 96, attack: 0.06, sustain: 0.18, release: 0.4, shape: 0, slide: -0.4 }),
      n('white', 0.4, bp(4600, 8), { attack: 0.08, at: 0.08, gain: 0.28, tremolo: 18 }),
    ],
    gain: 0.4,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.1,
    maxPerFrame: 2,
    maxDist: 30,
  },
  warden_telegraph: {
    layers: [
      z(fromTuple(T.warden_telegraph, { slide: 0.5 })),
      n('white', 0.5, bp(5200, 9), { attack: 0.32, at: 0.1, gain: 0.32, sweep: 1.5 }),
    ],
    gain: 0.4,
    pitchVar: 0.04,
    reverb: 0.42,
    delay: 0.08,
    maxPerFrame: 2,
    maxDist: 32,
  },
  warden_attack: {
    layers: [
      z({ freq: 72, sustain: 0.1, release: 0.36, shape: 0, slide: -1.2 }),
      n('brown', 0.32, lp(420), { gain: 0.8 }),
      n('white', 0.24, hp(5200, 2), { at: 0.03, gain: 0.35 }),
    ],
    gain: 0.45,
    pitchVar: 0.06,
    reverb: 0.4,
    delay: 0.08,
    maxPerFrame: 2,
    maxDist: 32,
  },
  warden_pulse: {
    layers: [
      z(fromTuple(T.warden_pulse, { slide: 0.6, tremolo: 0.25 })),
      n('white', 1.1, bp(6200, 10), { attack: 0.28, gain: 0.4, sweep: 0.6, tremolo: 11 }),
      n('pink', 0.8, lp(700), { attack: 0.3, gain: 0.5, sweep: 0.4 }),
    ],
    gain: 0.45,
    pitchVar: 0.05,
    reverb: 0.55,
    delay: 0.14,
    maxPerFrame: 1,
    minGapTicks: 30,
    maxDist: 34,
  },
  warden_hurt: {
    layers: [
      n('white', 0.1, bp(3900, 6), { gain: 0.7 }),
      z({ freq: 150, sustain: 0.03, release: 0.14, shape: 0, slide: -1 }, 0, 0.7),
    ],
    gain: 0.34,
    pitchVar: 0.1,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 3,
    maxDist: 26,
  },
  warden_move: {
    layers: [
      n('brown', 0.18, lp(260), { attack: 0.02 }),
      n('white', 0.08, hp(6000, 2), { at: 0.04, gain: 0.2 }),
    ],
    gain: 0.2,
    pitchVar: 0.08,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 2,
    maxDist: 22,
  },
  warden_death: {
    layers: [
      n('white', 0.16, bp(3000, 4)),
      n('white', 0.7, hp(5000, 3), { at: 0.1, gain: 0.5, tremolo: 24, sweep: 0.7 }),
      z({ freq: 60, sustain: 0.2, release: 0.7, shape: 0, slide: -0.5 }, 0.12, 0.9),
    ],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.5,
    delay: 0.1,
    maxPerFrame: 2,
    maxDist: 34,
  },

  // --- Vellum Phantom: almost silent, then a sheet tears ------------------------------------------
  vellum_aggro: {
    layers: [n('white', 0.34, bp(2400, 1.4), { attack: 0.16, sweep: 1.7, gain: 0.8 })],
    gain: 0.2,
    pitchVar: 0.1,
    reverb: 0.3,
    delay: 0.08,
    maxPerFrame: 2,
    maxDist: 24,
  },
  vellum_telegraph: {
    layers: [
      n('white', 0.22, hp(3400, 1), { attack: 0.02, tremolo: 34, gain: 0.8 }),
      z({ freq: 540, attack: 0.02, sustain: 0.08, release: 0.1, shape: 1, slide: 4 }, 0.04, 0.3),
    ],
    gain: 0.3,
    pitchVar: 0.06,
    reverb: 0.2,
    delay: 0.05,
    maxPerFrame: 3,
    maxDist: 28,
  },
  vellum_attack: {
    layers: [
      n('white', 0.16, bp(3200, 1.2), { sweep: 0.45 }),
      z({ freq: 420, sustain: 0.03, release: 0.12, shape: 1, slide: -5 }, 0.01, 0.4),
    ],
    gain: 0.3,
    pitchVar: 0.1,
    reverb: 0.18,
    delay: 0.05,
    maxPerFrame: 3,
    maxDist: 26,
  },
  vellum_ambush: {
    layers: [
      n('white', 0.12, bp(1800, 1), { attack: 0.08, sweep: 2, gain: 0.7 }),
      n('white', 0.26, hp(2600, 0.9), { at: 0.1, sweep: 0.55, tremolo: 42 }),
      z(fromTuple(T.vellum_ambush, { slide: -3 }), 0.08, 0.45),
    ],
    gain: 0.3,
    pitchVar: 0.08,
    reverb: 0.24,
    delay: 0.08,
    maxPerFrame: 3,
    maxDist: 30,
  },
  vellum_hurt: {
    layers: [n('white', 0.09, bp(2900, 1.6), { sweep: 0.6 })],
    gain: 0.26,
    pitchVar: 0.14,
    reverb: 0.12,
    delay: 0,
    maxPerFrame: 4,
    maxDist: 24,
  },
  vellum_move: {
    layers: [n('white', 0.12, bp(3800, 1.2), { attack: 0.05, gain: 0.6 })],
    gain: 0.08,
    pitchVar: 0.16,
    reverb: 0.1,
    delay: 0,
    maxPerFrame: 2,
    maxDist: 14,
  },
  vellum_death: {
    layers: [
      n('white', 0.4, hp(2200, 0.9), { sweep: 0.4, tremolo: 28 }),
      n('pink', 0.3, bp(1100, 1), { at: 0.3, gain: 0.35, attack: 0.08 }),
    ],
    gain: 0.34,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 3,
    maxDist: 28,
  },

  // --- Monochrome Auditor: a ledger that hums and takes -------------------------------------------
  auditor_aggro: {
    layers: [
      z({ freq: 180, attack: 0.1, sustain: 0.2, release: 0.3, shape: 0, shapeCurve: 0.5, tremolo: 0.2 }),
      n('white', 0.03, bp(3000, 5), { at: 0.24, gain: 0.5 }),
      n('white', 0.03, bp(3000, 5), { at: 0.32, gain: 0.5 }),
    ],
    gain: 0.3,
    pitchVar: 0.05,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 2,
    maxDist: 28,
  },
  auditor_telegraph: {
    layers: [
      z({ freq: 260, attack: 0.18, sustain: 0.24, release: 0.12, shape: 0, shapeCurve: 0.5, slide: -0.7 }),
      n('pink', 0.5, bp(900, 5), { attack: 0.34, sweep: 0.5, gain: 0.45 }),
    ],
    gain: 0.34,
    pitchVar: 0.04,
    reverb: 0.3,
    delay: 0.1,
    maxPerFrame: 2,
    maxDist: 30,
  },
  auditor_attack: {
    layers: [
      n('white', 0.05, bp(2200, 3)),
      z({ freq: 330, sustain: 0.05, release: 0.2, shape: 2, slide: -3 }, 0.01, 0.7),
    ],
    gain: 0.34,
    pitchVar: 0.08,
    reverb: 0.24,
    delay: 0.08,
    maxPerFrame: 3,
    maxDist: 30,
  },
  auditor_drain: {
    layers: [
      z(fromTuple(T.auditor_drain, { slide: -0.3, tremolo: 0.3 })),
      n('pink', 1, bp(1500, 7), { attack: 0.3, sweep: 0.28, gain: 0.45 }),
    ],
    gain: 0.35,
    pitchVar: 0.03,
    reverb: 0.4,
    delay: 0.14,
    maxPerFrame: 2,
    minGapTicks: 45,
    maxDist: 28,
  },
  auditor_hurt: {
    layers: [
      z({ freq: 240, sustain: 0.03, release: 0.12, shape: 2, slide: -4 }),
      n('white', 0.05, bp(2600, 3), { gain: 0.4 }),
    ],
    gain: 0.28,
    pitchVar: 0.1,
    reverb: 0.18,
    delay: 0,
    maxPerFrame: 3,
    maxDist: 26,
  },
  auditor_move: {
    layers: [z({ freq: 120, attack: 0.06, sustain: 0.08, release: 0.12, shape: 0, shapeCurve: 0.5 })],
    gain: 0.12,
    pitchVar: 0.06,
    reverb: 0.2,
    delay: 0,
    maxPerFrame: 2,
    maxDist: 18,
  },
  auditor_death: {
    layers: [
      z({ freq: 220, sustain: 0.18, release: 0.7, shape: 0, shapeCurve: 0.5, slide: -1.1, tremolo: 0.4 }),
      n('white', 0.05, bp(1800, 3), { at: 0.5, gain: 0.8 }),
    ],
    gain: 0.4,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.16,
    maxPerFrame: 2,
    maxDist: 30,
  },

  // --- Zone Boss, White Void: Alabaster Coral. Brittle, porous, hollow --------------------------------
  coral_telegraph: {
    layers: [
      n('white', 0.7, bp(2800, 7), { attack: 0.5, tremolo: 14, sweep: 1.6, gain: 0.7 }),
      z({ freq: 196, attack: 0.3, sustain: 0.24, release: 0.2, shape: 0, slide: 0.4 }, 0, 0.6),
    ],
    gain: 0.45,
    pitchVar: 0.03,
    reverb: 0.5,
    delay: 0.1,
    maxPerFrame: 1,
  },
  coral_attack: {
    layers: [
      n('white', 0.2, bp(1900, 2.4)),
      n('white', 0.3, hp(4400, 2), { at: 0.05, gain: 0.45, tremolo: 30 }),
      z({ freq: 104, sustain: 0.08, release: 0.4, shape: 0, slide: -0.8 }, 0, 0.8),
    ],
    gain: 0.5,
    pitchVar: 0.05,
    reverb: 0.45,
    delay: 0.1,
    maxPerFrame: 1,
  },
  coral_phase: {
    layers: [
      n('white', 0.9, bp(2400, 3), { tremolo: 20, sweep: 0.5 }),
      z({ freq: 88, attack: 0.04, sustain: 0.5, release: 0.9, shape: 0, slide: 0.3 }, 0.1, 0.9),
    ],
    gain: 0.55,
    pitchVar: 0.02,
    reverb: 0.6,
    delay: 0.16,
    maxPerFrame: 1,
    minGapTicks: SECTOR4_PHASE_MIN_GAP_TICKS,
  },
  coral_death: {
    layers: [
      n('white', 0.24, bp(1600, 2)),
      n('white', 1.3, hp(3600, 1.6), { at: 0.14, tremolo: 17, sweep: 0.5, gain: 0.6 }),
      n('brown', 1, lp(360), { at: 0.1, gain: 0.8 }),
    ],
    gain: 0.6,
    pitchVar: 0,
    reverb: 0.6,
    delay: 0.18,
    maxPerFrame: 1,
  },

  // --- Zone Boss, Schematic Vellum: The Compass Vector. One leg scores, one leg lands ------------------
  compass_telegraph: {
    layers: [
      z({ freq: 520, attack: 0.05, sustain: 0.55, release: 0.1, shape: 1, slide: 1.4, tremolo: 0.45 }),
      n('white', 0.6, bp(5600, 6), { attack: 0.4, gain: 0.35 }),
    ],
    gain: 0.42,
    pitchVar: 0.02,
    reverb: 0.28,
    delay: 0.1,
    maxPerFrame: 1,
  },
  compass_attack: {
    layers: [
      n('white', 0.34, bp(4200, 3), { sweep: 0.5, gain: 0.8 }),
      z({ freq: 130, sustain: 0.05, release: 0.3, shape: 2, slide: -1.6 }, 0.12, 0.9),
    ],
    gain: 0.5,
    pitchVar: 0.05,
    reverb: 0.3,
    delay: 0.12,
    maxPerFrame: 1,
  },
  compass_phase: {
    layers: [
      z({ freq: 330, attack: 0.02, sustain: 0.5, release: 0.6, shape: 1, slide: 1.2, repeatTime: 0.12 }),
      n('white', 0.05, bp(2600, 3), { at: 0.6 }),
      n('brown', 0.7, lp(420), { at: 0.6, gain: 0.9 }),
    ],
    gain: 0.55,
    pitchVar: 0.02,
    reverb: 0.42,
    delay: 0.16,
    maxPerFrame: 1,
    minGapTicks: SECTOR4_PHASE_MIN_GAP_TICKS,
  },
  compass_death: {
    layers: [
      z({ freq: 640, sustain: 0.3, release: 0.9, shape: 1, slide: -2.6, tremolo: 0.4 }),
      n('white', 0.12, bp(2200, 2), { at: 0.7, gain: 0.8 }),
      n('brown', 0.9, lp(340), { at: 0.72 }),
    ],
    gain: 0.6,
    pitchVar: 0,
    reverb: 0.5,
    delay: 0.18,
    maxPerFrame: 1,
  },

  // --- Zone Boss, Frost Monolith: Gold-Veined Monolith. Ice load, then a seam lets go ------------------
  monolith4_telegraph: {
    layers: [
      n('brown', 0.8, lp(240), { attack: 0.6 }),
      n('white', 0.5, bp(5800, 12), { attack: 0.3, at: 0.24, gain: 0.35 }),
    ],
    gain: 0.5,
    pitchVar: 0.02,
    reverb: 0.55,
    delay: 0.08,
    maxPerFrame: 1,
  },
  monolith4_attack: {
    layers: [
      n('white', 0.08, bp(2600, 4)),
      z({ freq: 54, sustain: 0.14, release: 0.6, shape: 0, slide: -0.6 }),
      n('white', 0.4, hp(5400, 3), { at: 0.06, gain: 0.35, tremolo: 22 }),
    ],
    gain: 0.55,
    pitchVar: 0.04,
    reverb: 0.55,
    delay: 0.08,
    maxPerFrame: 1,
  },
  monolith4_phase: {
    layers: [
      n('white', 0.1, bp(1900, 3)),
      n('white', 0.1, bp(2300, 3), { at: 0.22 }),
      n('white', 0.12, bp(1500, 3), { at: 0.4 }),
      z({ freq: 48, attack: 0.1, sustain: 0.7, release: 1, shape: 0, slide: 0.2 }, 0.3, 0.9),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.65,
    delay: 0.14,
    maxPerFrame: 1,
    minGapTicks: SECTOR4_PHASE_MIN_GAP_TICKS,
  },
  monolith4_death: {
    layers: [
      n('white', 0.2, bp(1700, 2)),
      z({ freq: 42, sustain: 0.5, release: 1.4, shape: 0, slide: -0.2 }, 0.06, 1),
      n('white', 1.4, hp(4800, 2), { at: 0.2, gain: 0.4, sweep: 0.5, tremolo: 13 }),
    ],
    gain: 0.65,
    pitchVar: 0,
    reverb: 0.7,
    delay: 0.16,
    maxPerFrame: 1,
  },

  // --- Capstone: Ink Colossus. Capacitor bank, wet ink, hydraulic weight -------------------------------
  colossus_telegraph: {
    layers: [
      z({ freq: 90, attack: 0.5, sustain: 0.3, release: 0.12, shape: 2, slide: 1.4 }),
      n('white', 0.85, bp(3400, 5), { attack: 0.7, tremolo: 40, sweep: 1.8, gain: 0.4 }),
    ],
    gain: 0.5,
    pitchVar: 0.02,
    reverb: 0.4,
    delay: 0.1,
    maxPerFrame: 1,
  },
  colossus_attack: {
    layers: [
      z({ freq: 62, sustain: 0.12, release: 0.5, shape: 0, slide: -0.9 }),
      n('white', 0.22, hp(3000, 1.4), { tremolo: 55, gain: 0.7 }),
      n('brown', 0.5, lp(500), { at: 0.04, sweep: 0.4, gain: 0.8 }),
    ],
    gain: 0.55,
    pitchVar: 0.04,
    reverb: 0.45,
    delay: 0.1,
    maxPerFrame: 1,
  },
  colossus_shock: {
    layers: [
      z(fromTuple(T.colossus_shock, { slide: 0.4 }), 0, 0.7),
      n('white', 0.9, hp(2600, 1.2), { at: 0.5, tremolo: 50, sweep: 0.6, gain: 0.75 }),
      z({ freq: 46, sustain: 0.2, release: 0.9, shape: 0, slide: -0.4 }, 0.5, 1),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.55,
    delay: 0.16,
    maxPerFrame: 1,
    minGapTicks: SECTOR4_PHASE_MIN_GAP_TICKS,
  },
  colossus_death: {
    layers: [
      n('white', 0.5, hp(2400, 1), { tremolo: 46, sweep: 0.4 }),
      z({ freq: 70, sustain: 0.4, release: 1.6, shape: 0, slide: -0.35 }, 0.2, 1),
      n('brown', 1.7, lp(420), { at: 0.35, sweep: 0.35, gain: 0.9 }),
    ],
    gain: 0.7,
    pitchVar: 0,
    reverb: 0.6,
    delay: 0.2,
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
const bossSet = (p: string, phase = `${p}_phase`) =>
  ({ telegraph: `${p}_telegraph`, attack: `${p}_attack`, phase, death: `${p}_death` }) as const;

export const SECTOR4_EVENT_SOUNDS: Record<string, string> = {
  ...enemyEvents('drafting_drone', set('drafting')),
  ...enemyEvents('cryo_lock_warden', set('warden')),
  ...enemyEvents('vellum_phantom', set('vellum')),
  ...enemyEvents('monochrome_auditor', set('auditor')),

  'enemy_ability:drafting_drone:suppression_volley': 'drafting_attack',
  'enemy_ability:cryo_lock_warden:cryo_pulse': 'warden_pulse',
  'enemy_ability:vellum_phantom:ambush': 'vellum_ambush',
  'enemy_ability:monochrome_auditor:drain': 'auditor_drain',

  ...bossEvents('alabaster_coral', bossSet('coral')),
  ...bossEvents('compass_vector', bossSet('compass')),
  ...bossEvents('gold_veined_titan', bossSet('monolith4')),
  ...bossEvents(SECTOR4_CAPSTONE_BOSS_ID, bossSet('colossus', 'colossus_shock')),
};
