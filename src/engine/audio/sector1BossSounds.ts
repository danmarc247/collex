/**
 * Procedural sound sets of the three Zone Bosses of Sector I, and the cues the shared boss body
 * (`understudy`) was missing. Until now all three bosses played the Ochre Sovereign cues.
 * Rorschach Auditor: wet ink, mirrored strokes. DECK-05 Sovereign: turntable, tape and feedback.
 * Prussian Architect: vault steel, chalk and a lamp that burns too bright. Pure data.
 */
import { bossEvents, bp, hp, lp, n, type SectorSoundDef, z } from './soundSetKit';

export const SECTOR1_ZONE_BOSS_SOUND_IDS = [
  'rorschach_auditor',
  'deck05_sovereign',
  'prussian_architect',
] as const;

/** Zone (tileset id) to the sound id of its boss. */
export const SECTOR1_BOSS_SOUND_BY_ZONE = Object.freeze({
  corroded_noir: 'rorschach_auditor',
  subdeck_media: 'deck05_sovereign',
  cyanotype_vault: 'prussian_architect',
} as const);

const PHASE_GAP = 60;

export const SECTOR1_BOSS_SOUNDS: Record<string, SectorSoundDef> = {
  // --- Rorschach Auditor: every stroke comes twice, the second one reversed -------------------------
  telegraph_rorschach_auditor: {
    layers: [
      n('pink', 0.34, bp(700, 2.6), { attack: 0.28, sweep: 2.4, gain: 0.8 }),
      n('pink', 0.34, bp(1680, 2.6), { attack: 0.02, sweep: 0.42, at: 0.34, gain: 0.7 }),
      z({ freq: 64, attack: 0.3, sustain: 0.1, release: 0.2, shape: 0, slide: 0.8 }, 0, 0.8),
    ],
    gain: 0.55,
    pitchVar: 0.03,
    reverb: 0.5,
    delay: 0.2,
    maxPerFrame: 1,
  },
  attack_rorschach_auditor: {
    layers: [
      n('white', 0.2, bp(2600, 1.1), { attack: 0.002, sweep: 0.3, gain: 0.8 }),
      n('brown', 0.5, lp(620), { attack: 0.004, sweep: 0.4, at: 0.03 }),
      z({ freq: 96, release: 0.34, shape: 0, slide: -2.4 }, 0.02, 0.9),
      n('pink', 0.22, bp(900, 1.8), { attack: 0.17, sweep: 2.8, at: 0.24, gain: 0.45 }),
    ],
    gain: 0.75,
    pitchVar: 0.05,
    reverb: 0.4,
    delay: 0.15,
    maxPerFrame: 1,
  },
  phase_rorschach_auditor: {
    layers: [
      n('brown', 1.5, bp(240, 1.4), { attack: 0.5, sweep: 3.4 }),
      n('white', 0.9, bp(3200, 3), { attack: 0.02, sweep: 0.25, at: 0.5, gain: 0.55 }),
      z({ freq: 41, attack: 0.02, sustain: 0.4, release: 1, shape: 0, slide: -0.3 }, 0.5),
      z(
        { freq: 233, attack: 0.05, sustain: 0.3, release: 0.8, shape: 2, modulation: 3.1, filter: -1800 },
        0.5,
        0.45,
      ),
    ],
    gain: 0.9,
    pitchVar: 0.01,
    reverb: 0.75,
    delay: 0.35,
    maxPerFrame: 1,
    minGapTicks: PHASE_GAP,
  },
  death_rorschach_auditor: {
    layers: [
      n('brown', 2.2, lp(900), { attack: 0.01, sweep: 0.16 }),
      n('pink', 1.1, bp(1500, 2.2), { attack: 0.03, sweep: 0.3, at: 0.25, gain: 0.6 }),
      z({ freq: 52, sustain: 0.4, release: 1.5, shape: 0, slide: -0.6 }, 0, 0.95),
      // The last page is torn off.
      n('white', 0.42, hp(2600), { attack: 0.3, sweep: 1.6, at: 1.5, gain: 0.5 }),
    ],
    gain: 1,
    pitchVar: 0,
    reverb: 0.8,
    delay: 0.3,
    maxPerFrame: 1,
  },

  // --- DECK-05 Sovereign: tape spin-up, cone slam, feedback, needle lift ------------------------------
  telegraph_deck05_sovereign: {
    layers: [
      z({ freq: 90, attack: 0.36, sustain: 0.12, release: 0.08, shape: 2, slide: 9, filter: -1600 }, 0, 0.7),
      n('white', 0.5, bp(1900, 6), { attack: 0.4, sweep: 1.9, tremolo: 0.6, gain: 0.55 }),
      z({ freq: 1240, attack: 0.2, sustain: 0.1, release: 0.1, shape: 0, slide: 3 }, 0.2, 0.2),
    ],
    gain: 0.5,
    pitchVar: 0.02,
    reverb: 0.35,
    delay: 0.3,
    maxPerFrame: 1,
  },
  attack_deck05_sovereign: {
    layers: [
      z({ freq: 58, release: 0.5, shape: 0, slide: -1.8 }),
      z({ freq: 174, release: 0.24, shape: 3, slide: -7, bitCrush: 0.3, filter: -900 }, 0, 0.5),
      n('brown', 0.45, lp(480), { attack: 0.002, gain: 0.9 }),
      n('white', 0.12, bp(3400, 2), { attack: 0.004, sweep: 0.6, at: 0.09, gain: 0.45 }),
    ],
    gain: 0.8,
    pitchVar: 0.03,
    reverb: 0.3,
    delay: 0.45,
    maxPerFrame: 1,
  },
  phase_deck05_sovereign: {
    layers: [
      // The platter stops, then all cones answer at once.
      z({ freq: 420, attack: 0.01, sustain: 0.1, release: 0.4, shape: 2, slide: -14, filter: -2200 }, 0, 0.6),
      z({ freq: 46, attack: 0.02, sustain: 0.5, release: 1, shape: 0, slide: -0.4 }, 0.46),
      z({ freq: 932, attack: 0.3, sustain: 0.4, release: 0.6, shape: 0, slide: 0.6, tremolo: 0.3 }, 0.5, 0.3),
      n('pink', 1.2, bp(1100, 2.4), { attack: 0.03, sweep: 0.5, tremolo: 0.5, at: 0.46, gain: 0.6 }),
    ],
    gain: 0.9,
    pitchVar: 0.01,
    reverb: 0.6,
    delay: 0.6,
    maxPerFrame: 1,
    minGapTicks: PHASE_GAP,
  },
  death_deck05_sovereign: {
    layers: [
      z(
        { freq: 220, sustain: 0.3, release: 1.4, shape: 2, slide: -2.4, tremolo: 0.35, filter: -1200 },
        0,
        0.7,
      ),
      z({ freq: 44, sustain: 0.4, release: 1.6, shape: 0, slide: -0.5 }, 0.1),
      n('brown', 1.8, lp(700), { attack: 0.01, sweep: 0.2, gain: 0.85 }),
      // Needle lift and the run-out groove.
      n('white', 0.07, bp(4200, 2), { attack: 0.002, at: 1.7, gain: 0.55 }),
      n('white', 0.6, hp(3600), { attack: 0.05, tremolo: 0.8, at: 1.8, gain: 0.2 }),
    ],
    gain: 1,
    pitchVar: 0,
    reverb: 0.6,
    delay: 0.5,
    maxPerFrame: 1,
  },

  // --- Prussian Architect: bolts, a chalk line, an exposure flash ----------------------------------------
  telegraph_prussian_architect: {
    layers: [
      n('white', 0.44, bp(3300, 5), { attack: 0.3, sweep: 1.5, gain: 0.6 }),
      z({ freq: 138, attack: 0.02, release: 0.12, shape: 1 }, 0, 0.5),
      z({ freq: 138, attack: 0.02, release: 0.12, shape: 1 }, 0.24, 0.6),
      z({ freq: 74, attack: 0.3, sustain: 0.12, release: 0.12, shape: 1, slide: 1.2 }, 0.1, 0.7),
    ],
    gain: 0.5,
    pitchVar: 0.02,
    reverb: 0.6,
    delay: 0.2,
    maxPerFrame: 1,
  },
  attack_prussian_architect: {
    layers: [
      z({ freq: 82, release: 0.6, shape: 1, slide: -1.1 }),
      z({ freq: 347, release: 0.5, shape: 1, modulation: 1.7, filter: -600 }, 0.004, 0.4),
      n('brown', 0.5, lp(420), { attack: 0.002, gain: 0.95 }),
      n('white', 0.09, bp(4600, 1.6), { attack: 0.001, gain: 0.5 }),
    ],
    gain: 0.8,
    pitchVar: 0.03,
    reverb: 0.65,
    delay: 0.2,
    maxPerFrame: 1,
  },
  phase_prussian_architect: {
    layers: [
      n('white', 0.5, bp(1400, 1.4), { attack: 0.42, sweep: 4, gain: 0.7 }),
      n('white', 0.16, hp(3000), { attack: 0.001, at: 0.5, gain: 0.7 }),
      z({ freq: 55, attack: 0.01, sustain: 0.5, release: 1.1, shape: 1, slide: -0.3 }, 0.5),
      z({ freq: 311, attack: 0.02, sustain: 0.2, release: 1.2, shape: 1, modulation: 2.2 }, 0.52, 0.35),
      n('brown', 1.3, lp(360), { attack: 0.02, at: 0.5, gain: 0.9 }),
    ],
    gain: 0.9,
    pitchVar: 0.01,
    reverb: 0.85,
    delay: 0.3,
    maxPerFrame: 1,
    minGapTicks: PHASE_GAP,
  },
  death_prussian_architect: {
    layers: [
      z({ freq: 65, sustain: 0.4, release: 1.7, shape: 1, slide: -0.5 }),
      n('brown', 2.3, lp(560), { attack: 0.01, sweep: 0.2, gain: 0.95 }),
      z({ freq: 262, release: 0.9, shape: 1, modulation: 1.9 }, 0.35, 0.4),
      z({ freq: 208, release: 1, shape: 1, modulation: 1.9 }, 0.8, 0.4),
      // The vault door falls shut.
      z({ freq: 48, release: 0.9, shape: 0, slide: -0.8 }, 1.5, 0.9),
      n('pink', 0.5, bp(900, 1.2), { attack: 0.002, sweep: 0.4, at: 1.5, gain: 0.6 }),
    ],
    gain: 1,
    pitchVar: 0,
    reverb: 0.9,
    delay: 0.25,
    maxPerFrame: 1,
  },

  // --- Shared boss body: notices, takes a hit, walks -------------------------------------------------------
  aggro_understudy: {
    layers: [
      z({ freq: 72, attack: 0.18, sustain: 0.2, release: 0.5, shape: 2, slide: 0.9, filter: -900 }),
      n('brown', 0.8, bp(340, 1.8), { attack: 0.2, sweep: 1.8, gain: 0.8 }),
    ],
    gain: 0.6,
    pitchVar: 0.03,
    reverb: 0.6,
    delay: 0.25,
    maxPerFrame: 1,
    minGapTicks: 30,
  },
  hurt_understudy: {
    layers: [
      n('white', 0.09, bp(2100, 1.6), { attack: 0.001, sweep: 0.6, gain: 0.7 }),
      z({ freq: 128, release: 0.14, shape: 1, slide: -3 }, 0, 0.8),
    ],
    gain: 0.35,
    pitchVar: 0.1,
    reverb: 0.25,
    delay: 0,
    maxPerFrame: 1,
    minGapTicks: 8,
  },
  move_understudy: {
    layers: [
      n('brown', 0.26, lp(260), { attack: 0.004 }),
      n('pink', 0.12, bp(1300, 2), { attack: 0.02, sweep: 0.7, at: 0.05, gain: 0.35 }),
    ],
    gain: 0.35,
    pitchVar: 0.08,
    reverb: 0.3,
    delay: 0,
    maxPerFrame: 1,
    minGapTicks: 14,
    maxDist: 26,
  },
};

const set = (id: string) => ({
  telegraph: `telegraph_${id}`,
  attack: `attack_${id}`,
  phase: `phase_${id}`,
  death: `death_${id}`,
});

export const SECTOR1_BOSS_EVENT_SOUNDS: Record<string, string> = {
  ...Object.assign({}, ...SECTOR1_ZONE_BOSS_SOUND_IDS.map((id) => bossEvents(id, set(id)))),
  'aggro:understudy': 'aggro_understudy',
  'hurt:understudy': 'hurt_understudy',
  'move:understudy': 'move_understudy',
};
