/**
 * Procedural sound sets for Sector IV (Blueprint & Bleached Space): four enemies, three Zone
 * Bosses and the Ink Colossus. Palette: dry servo ticks, paper, ice, wet ink and high voltage,
 * in a bright room with a short tail. Pure data, merged into `SOUNDS` / `EVENT_SOUNDS`.
 */
import { bossEvents, bp, enemyEvents, fromTuple, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

export { SECTOR4_DESIGN_ZZFX_TUPLES } from './sector4EnemyLayers';

import { SECTOR4_ENEMY_LAYERS, SECTOR4_DESIGN_ZZFX_TUPLES as T } from './sector4EnemyLayers';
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
  ...SECTOR4_ENEMY_LAYERS,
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
