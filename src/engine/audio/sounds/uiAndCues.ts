/**
 * UI cues, hero effect event mappings, level-up and rarity-unlock sound definitions.
 * Pure data and stateless cue rate-limiting; merged into `SOUNDS` and wired by the audio engine.
 */
import type { UiSoundName } from '../api';
import { hp, n, type SectorSoundDef, z } from '../soundSetKit';

// --- Hero effect event sound map ---

/** Existing sounds for what the hero's skills and the Prop-Tool set off after the cast or the swing. */
export const HERO_EFFECT_EVENT_SOUNDS: Record<string, string> = {
  'heroEffect:strobe': 'propBreak_electronic',
  'heroEffect:mark': 'telegraph_drone',
  'heroEffect:strike': 'combo_overload',
  'heroEffect:guard': 'equip',
  'heroEffect:return': 'passive_deflect',
  'heroEffect:zone': 'combo_corrosive_melt',
  'heroEffect:boost': 'stim',
};

// --- Level-up sound ---

export const LEVEL_UP_SOUNDS: Record<string, SectorSoundDef> = {
  // A low D and two quick steps up (A4, D5): short enough to sit under the longer rarity chord.
  level_up: {
    layers: [
      z({ freq: 73.4, attack: 0.005, sustain: 0.1, release: 0.45, shape: 0, volume: 0.8 }),
      z({ freq: 440, attack: 0.005, release: 0.3, shape: 0, volume: 0.45 }, 0.03),
      z({ freq: 587.3, attack: 0.005, release: 0.55, shape: 0, volume: 0.45 }, 0.13),
      n('pink', 0.4, hp(4200), { attack: 0.08, gain: 0.1 }),
    ],
    gain: 0.55,
    pitchVar: 0,
    reverb: 0.3,
    delay: 0.1,
  },
};

export const LEVEL_UP_EVENT_SOUNDS: Record<string, string> = { levelUp: 'level_up' };

// --- Rarity unlock sound ---

export const RARITY_SOUNDS: Record<string, SectorSoundDef> = {
  // Four rising tones (D5, F#5, A5, D6) over a low D and a breath of air: longer than any pickup,
  // softer than an Artifact drop.
  rarity_unlock: {
    layers: [
      z({ freq: 73.4, attack: 0.01, sustain: 0.2, release: 0.9, shape: 0, volume: 0.7 }),
      z({ freq: 587.3, attack: 0.01, release: 0.5, shape: 0, volume: 0.5 }, 0.02),
      z({ freq: 740, attack: 0.01, release: 0.55, shape: 0, volume: 0.5 }, 0.14),
      z({ freq: 880, attack: 0.01, release: 0.65, shape: 0, volume: 0.5 }, 0.26),
      z({ freq: 1174.7, attack: 0.015, sustain: 0.1, release: 1.1, shape: 0, volume: 0.45 }, 0.38),
      n('pink', 0.9, hp(5200), { attack: 0.35, at: 0.1, gain: 0.12 }),
    ],
    gain: 0.6,
    pitchVar: 0,
    reverb: 0.4,
    delay: 0.2,
    maxPerFrame: 1,
  },
};

export const RARITY_EVENT_SOUNDS: Record<string, string> = { rarityUnlock: 'rarity_unlock' };

// --- UI cues ---

export const UI_SOUNDS = {
  typing: 'ui_typing',
  word: 'ui_word',
  hover: 'ui_hover',
  click: 'ui_click',
  open: 'ui_open',
  close: 'ui_close',
  deny: 'ui_deny',
  equip: 'ui_equip',
  tab: 'ui_tab',
  lowHealth: 'ui_low_health',
  partner: 'silence_radio_ping',
} as const satisfies Record<UiSoundName, string>;

export type { UiSoundName };

/** Menus can stay open on a single simulation tick. Use the audio clock for hover instead. */
export function createUiCues() {
  let lastTyping = -Infinity;
  let lastHover = -Infinity;
  return (name: UiSoundName, now: number, counts: Map<string, number>) => {
    // A slow frame can reveal several characters. Never stack their transients.
    if (name === 'typing') {
      if (now - lastTyping < 0.01) return;
      lastTyping = now;
    }
    if (name === 'hover') {
      if (now - lastHover < 0.065) return;
      lastHover = now;
    }
    const sound = UI_SOUNDS[name];
    counts.delete(sound);
    return sound;
  };
}
