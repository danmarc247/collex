/**
 * Procedural sound definitions and event routing table for Sector 1 enemies,
 * the Ochre Sovereign boss, and Sector 1 Rare Elite affixes.
 * Pure data only — merged into `SOUNDS` and `EVENT_SOUNDS` in `./sounds`.
 */
import { bp, hp, lp, noiseLayer as n, type SectorSoundDef, z } from './soundSetKit';
export type Sector1SoundDef = SectorSoundDef;

import { SECTOR1_ENEMY_LAYERS } from './sector1EnemyLayers';
export const SECTOR1_BASE_ENEMY_KINDS = ['standin', 'runner', 'drone', 'enforcer', 'heretic'] as const;

export const SECTOR1_RARE_AFFIX_IDS = [
  'thermal_slag',
  'arc_conductor',
  'corrosive_leak',
  'armored_bulwark',
  'pack_commander',
  'volatile_sump',
] as const;

export const SECTOR1_ENEMY_SOUNDS: Record<string, Sector1SoundDef> = {
  ...SECTOR1_ENEMY_LAYERS,
  // --- Sector 1 Boss: Ochre Sovereign ---------------------------------------------------------
  telegraph_ochre_sovereign: {
    layers: [
      z({
        freq: 58,
        attack: 0.32,
        sustain: 0.18,
        release: 0.16,
        shape: 0,
        slide: 1.8,
        tremolo: 0.4,
        repeatTime: 0.06,
      }),
      z({ freq: 175, attack: 0.3, release: 0.14, shape: 2, slide: 6, filter: -1400 }, 0.02, 0.55),
      n(
        { color: 'brown', dur: 0.65, attack: 0.35, release: 0.25, filter: bp(260, 2.8), sweep: 2.2 },
        0,
        0.65,
      ),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.6,
    delay: 0.3,
    maxPerFrame: 1,
  },
  attack_ochre_sovereign: {
    layers: [
      z({ freq: 48, release: 0.55, shape: 0, slide: -1.4, volume: 1 }),
      z({ freq: 140, release: 0.38, shape: 2, slide: -6, filter: -900, volume: 0.8 }, 0.005, 0.75),
      n(
        { color: 'white', dur: 0.42, attack: 0.002, release: 0.4, filter: bp(1900, 1.4), sweep: 0.35 },
        0,
        0.8,
      ),
      n({ color: 'brown', dur: 0.65, attack: 0.002, release: 0.62, filter: lp(380) }, 0, 0.9),
    ],
    gain: 0.85,
    pitchVar: 0.02,
    reverb: 0.5,
    delay: 0.35,
    maxPerFrame: 1,
  },
  phase_ochre_sovereign: {
    layers: [
      // Vacuum inhale -> massive D1 sub-drop + dark D4/Ab4 overdrive phase roar
      n({ color: 'pink', dur: 0.24, attack: 0.2, release: 0.04, filter: bp(900, 2.5), sweep: 3.2 }, 0, 0.65),
      z({ freq: 36.7, attack: 0.015, sustain: 0.45, release: 1.1, shape: 0, slide: -0.5, volume: 1 }, 0.18),
      z(
        {
          freq: 293.7,
          attack: 0.04,
          sustain: 0.36,
          release: 0.85,
          shape: 2,
          slide: 10,
          modulation: 2.4,
          filter: -3200,
        },
        0.18,
        0.85,
      ),
      z(
        { freq: 415.3, attack: 0.06, sustain: 0.3, release: 0.8, shape: 5, slide: -4, filter: -2400 },
        0.21,
        0.65,
      ),
      n(
        { color: 'pink', dur: 1.15, attack: 0.06, release: 1.0, filter: bp(1400, 3.4), sweep: 2.2 },
        0.2,
        0.65,
      ),
    ],
    gain: 0.95,
    pitchVar: 0.01,
    reverb: 0.82,
    delay: 0.58,
    maxPerFrame: 1,
  },
  death_ochre_sovereign: {
    layers: [
      // 3-Stage Boss Collapse: (1) D1 core rupture, (2) chassis implosion, (3) D3-A3-D4 resonant victory toll
      z({ freq: 36.7, attack: 0.01, sustain: 0.55, release: 1.7, shape: 0, slide: -0.55, volume: 1 }),
      n({ color: 'brown', dur: 2.1, attack: 0.01, release: 1.95, filter: lp(640), sweep: 0.12 }, 0, 0.98),
      n(
        { color: 'pink', dur: 1.25, attack: 0.03, release: 1.15, filter: bp(1500, 2.2), sweep: 0.22 },
        0.32,
        0.68,
      ),
      z({ freq: 146.8, attack: 0.02, release: 1.5, shape: 0, volume: 0.6 }, 0.78),
      z({ freq: 220, attack: 0.03, release: 1.55, shape: 0, volume: 0.55 }, 0.86),
      z({ freq: 293.7, attack: 0.04, release: 1.65, shape: 0, volume: 0.5 }, 0.94),
      n(
        { color: 'white', dur: 0.85, attack: 0.02, release: 0.8, filter: bp(2800, 3), sweep: 0.28 },
        0.48,
        0.4,
      ),
    ],
    gain: 1.1,
    pitchVar: 0,
    reverb: 0.9,
    delay: 0.75,
    maxPerFrame: 1,
  },

  // --- Sector 1 Rare Elite Affixes ------------------------------------------------------------
  affix_thermal_slag: {
    layers: [
      n({ color: 'white', dur: 0.36, attack: 0.01, release: 0.33, filter: hp(3200), tremolo: 42 }),
      z({ freq: 180, release: 0.18, shape: 4, noise: 0.6, filter: -1400 }, 0, 0.55),
    ],
    gain: 0.45,
    pitchVar: 0.06,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 2,
  },
  affix_arc_conductor: {
    layers: [
      z({ freq: 2100, release: 0.12, shape: 5, slide: -65, bitCrush: 0.5, tremolo: 0.6, repeatTime: 0.02 }),
      n({ color: 'white', dur: 0.14, attack: 0.001, release: 0.13, filter: hp(4200), tremolo: 55 }, 0, 0.75),
    ],
    gain: 0.5,
    pitchVar: 0.06,
    reverb: 0.3,
    delay: 0.2,
    maxPerFrame: 2,
  },
  affix_corrosive_leak: {
    layers: [
      n({ color: 'pink', dur: 0.34, attack: 0.015, release: 0.3, filter: bp(2400, 3.2), tremolo: 24 }),
      z({ freq: 640, release: 0.07, shape: 0, slide: 18 }, 0.06, 0.5),
    ],
    gain: 0.4,
    pitchVar: 0.08,
    reverb: 0.25,
    delay: 0.1,
    maxPerFrame: 2,
  },
  affix_armored_bulwark: {
    layers: [
      z({ freq: 380, release: 0.35, shape: 0, modulation: 3.4 }),
      n({ color: 'white', dur: 0.22, attack: 0.001, release: 0.2, filter: bp(2600, 6.5) }, 0, 0.65),
    ],
    gain: 0.55,
    pitchVar: 0.04,
    reverb: 0.4,
    delay: 0.15,
    maxPerFrame: 2,
  },
  affix_pack_commander: {
    layers: [
      z({ freq: 294, attack: 0.03, sustain: 0.18, release: 0.25, shape: 2, filter: -1800 }),
      z({ freq: 440, attack: 0.04, sustain: 0.16, release: 0.26, shape: 2, filter: -2200 }, 0.02, 0.65),
    ],
    gain: 0.6,
    pitchVar: 0.02,
    reverb: 0.45,
    delay: 0.25,
    maxPerFrame: 2,
  },
  affix_volatile_sump: {
    layers: [
      z({ freq: 68, attack: 0.16, release: 0.28, shape: 2, slide: 4, filter: -500 }),
      n({ color: 'brown', dur: 0.44, attack: 0.14, release: 0.28, filter: bp(340, 2), sweep: 2.6 }, 0, 0.85),
      n({ color: 'white', dur: 0.12, attack: 0.002, release: 0.11, filter: hp(2000) }, 0.24, 0.65),
    ],
    gain: 0.7,
    pitchVar: 0.04,
    reverb: 0.45,
    delay: 0.25,
    maxPerFrame: 2,
  },
};

export const SECTOR1_ENEMY_EVENT_SOUNDS: Record<string, string> = {
  // Base archetypes
  'aggro:standin': 'aggro_standin',
  'attack:standin': 'attack_standin',
  'hurt:standin': 'hurt_standin',
  'move:standin': 'move_standin',
  'aggro:runner': 'aggro_runner',
  'attack:runner': 'attack_runner',
  'hurt:runner': 'hurt_runner',
  'move:runner': 'move_runner',
  'aggro:drone': 'aggro_drone',
  'attack:drone': 'attack_drone',
  'hurt:drone': 'hurt_drone',
  'move:drone': 'move_drone',
  'aggro:enforcer': 'aggro_enforcer',
  'attack:enforcer': 'attack_enforcer',
  'hurt:enforcer': 'hurt_enforcer',
  'move:enforcer': 'move_enforcer',
  'aggro:heretic': 'aggro_heretic',
  'attack:heretic': 'attack_heretic',
  'hurt:heretic': 'hurt_heretic',
  'move:heretic': 'move_heretic',
  // Sector 1 Boss: Ochre Sovereign
  'telegraph:ochre_sovereign': 'telegraph_ochre_sovereign',
  'attack:ochre_sovereign': 'attack_ochre_sovereign',
  'phase:ochre_sovereign': 'phase_ochre_sovereign',
  'death:ochre_sovereign': 'death_ochre_sovereign',
  'boss:telegraph:ochre_sovereign': 'telegraph_ochre_sovereign',
  'boss:attack:ochre_sovereign': 'attack_ochre_sovereign',
  'boss:phase:ochre_sovereign': 'phase_ochre_sovereign',
  'boss:death:ochre_sovereign': 'death_ochre_sovereign',
  // Sector 1 Rare Elite Affixes
  'affix:thermal_slag': 'affix_thermal_slag',
  'affix:arc_conductor': 'affix_arc_conductor',
  'affix:corrosive_leak': 'affix_corrosive_leak',
  'affix:armored_bulwark': 'affix_armored_bulwark',
  'affix:pack_commander': 'affix_pack_commander',
  'affix:volatile_sump': 'affix_volatile_sump',
};
