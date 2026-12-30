/**
 * Ambience of the single places from Sector II on: two signature layers for every later outpost, every
 * zone of Sectors II to V and the last map, plus how much of the shared world bed each place keeps.
 * The shared layers follow the room type (street, foundry, vault and so on); a white void or a frozen
 * hall would otherwise sound like a wet alley. Pure data. Not music: no notes in sequence, no beat.
 */
import type { LayerDef } from './layerTypes';
import { hearsRain } from './weatherAmbience';

/** Outpost by hub depth. Outpost-04 (depth 0) has its own spatial soundscape and no entry here. */
export const HUB_PLACES: Readonly<Record<number, string>> = Object.freeze({
  1: 'hub_foundry',
  2: 'hub_gallery',
  3: 'hub_bleach',
  4: 'hub_collapse',
});

export interface PlaceBed {
  /** Share of the shared world layers that is kept, 0..1. Layers that react to the run are never cut. */
  keep: number;
  /** Tags of shared layers that this place does not have at all. */
  without: readonly string[];
}

export const PLACE_BEDS: Readonly<Record<string, PlaceBed>> = Object.freeze({
  hub_foundry: { keep: 0.8, without: [] },
  sodium_lightbox: { keep: 0.7, without: ['fire'] },
  ferrofluid_forge: { keep: 1, without: [] },
  amber_dew: { keep: 0.55, without: ['wind'] },
  hub_gallery: { keep: 0.45, without: ['fire'] },
  bloom_gallery: { keep: 0.35, without: ['fire', 'city'] },
  triptych_monolith: { keep: 0.3, without: ['fire', 'city'] },
  polarized_prism: { keep: 0.35, without: ['fire', 'city'] },
  hub_bleach: { keep: 0.3, without: ['weather', 'water', 'fire', 'city'] },
  white_void: { keep: 0.08, without: ['weather', 'water', 'fire', 'city', 'machine'] },
  schematic_vellum: { keep: 0.2, without: ['weather', 'water', 'fire', 'city'] },
  frost_monolith: { keep: 0.35, without: ['water', 'fire', 'city'] },
  hub_collapse: { keep: 0.5, without: ['fire'] },
  splintered_web: { keep: 0.4, without: ['fire', 'city'] },
  astrolabe_abyss: { keep: 0.3, without: ['fire', 'city'] },
  synaptic_cortex: { keep: 0.35, without: ['fire', 'city'] },
  wet_room_finale: { keep: 0.15, without: ['fire', 'city', 'machine', 'wind'] },
});

const own = (
  place: string,
  gain: number,
  id: string,
  recipe: LayerDef['recipe'],
  reverb: number,
  delay = 0,
): LayerDef => ({ id, tags: ['place'], zones: {}, places: { [place]: gain }, recipe, reverb, delay });

export const PLACE_LAYERS: readonly LayerDef[] = [
  // --- Outpost II: the kiln breathes and something still drips from the ladle -----------------------
  own(
    'hub_foundry',
    0.7,
    'kiln_breath',
    {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 340, q: 0.9 }],
      level: 0.3,
      amp: { rate: 0.12, depth: 0.7 },
      sweep: { rate: 0.12, depth: 110 },
    },
    0.35,
  ),
  own(
    'hub_foundry',
    0.6,
    'ladle_drip',
    {
      kind: 'grains',
      grain: {
        dur: 0.55,
        attack: 0.003,
        release: 0.5,
        tone: { wave: 'sine', freq: 170, glide: [1.4, 0.7], level: 0.5 },
        noise: { color: 'white', filter: { type: 'bandpass', freq: 4200, q: 1.2 }, sweep: 0.4 },
        pitch: [0.8, 1.2],
      },
      interval: [4, 13],
      level: 0.14,
      spread: 0.5,
    },
    0.5,
    0.1,
  ),
  // --- Sodium Lightbox: lamps striking one by one -------------------------------------------------
  own(
    'sodium_lightbox',
    0.75,
    'sodium_bank_buzz',
    {
      kind: 'drone',
      wave: 'square',
      freqs: [100, 200],
      detune: 5,
      filters: [
        { type: 'bandpass', freq: 780, q: 2.2 },
        { type: 'lowpass', freq: 2600, q: 0.5 },
      ],
      level: 0.13,
      amp: { rate: 0.09, depth: 0.35 },
    },
    0.2,
  ),
  own(
    'sodium_lightbox',
    0.6,
    'lamp_strike',
    {
      kind: 'grains',
      grain: {
        dur: 1.4,
        attack: 0.004,
        release: 1.1,
        tone: { wave: 'sawtooth', freq: 100, detune: 9, glide: [0.94, 1], level: 0.45 },
        noise: { color: 'white', filter: { type: 'highpass', freq: 3800, q: 0.8 }, sweep: 0.5 },
        filter: { type: 'lowpass', freq: 5200, q: 0.6 },
        pitch: [0.95, 1.05],
      },
      interval: [5, 16],
      burst: [1, 3],
      gap: [0.3, 1.1],
      level: 0.1,
      spread: 0.9,
    },
    0.45,
    0.1,
  ),
  // --- Ferrofluid Forge: coils under load, fluid standing up ----------------------------------------
  own(
    'ferrofluid_forge',
    0.75,
    'magnet_thrum',
    {
      kind: 'fm',
      carrier: 46,
      ratio: 1.03,
      index: 1.6,
      filters: [{ type: 'lowpass', freq: 300, q: 1.1 }],
      level: 0.16,
      amp: { rate: 0.21, depth: 0.5 },
      indexLfo: { rate: 0.08, depth: 0.6 },
    },
    0.25,
  ),
  own(
    'ferrofluid_forge',
    0.6,
    'fluid_spikes',
    {
      kind: 'noiseBed',
      color: 'crackle',
      filters: [{ type: 'bandpass', freq: 1250, q: 4 }],
      level: 0.8,
      sweep: { rate: 0.19, depth: 520 },
      amp: { rate: 0.27, depth: 0.85 },
    },
    0.3,
    0.1,
  ),
  // --- Amber Dew: slow resin and whatever lives in it ----------------------------------------------
  own(
    'amber_dew',
    0.75,
    'resin_drip',
    {
      kind: 'grains',
      grain: {
        dur: 0.32,
        attack: 0.02,
        release: 0.27,
        tone: { wave: 'sine', freq: 240, glide: [0.8, 1.5, 0.9] },
        pitch: [0.6, 1.3],
      },
      interval: [1.2, 5.5],
      level: 0.2,
      spread: 0.8,
    },
    0.55,
    0.35,
  ),
  own(
    'amber_dew',
    0.55,
    'spore_hiss',
    {
      kind: 'noiseBed',
      color: 'pink',
      filters: [{ type: 'bandpass', freq: 3400, q: 5 }],
      level: 0.7,
      sweep: { rate: 0.05, depth: 700 },
      amp: { rate: 0.4, depth: 0.8 },
    },
    0.4,
  ),
  // --- Outpost III: a lens that keeps finding its focus ----------------------------------------------
  own(
    'hub_gallery',
    0.65,
    'lens_servo',
    {
      kind: 'grains',
      grain: {
        dur: 0.7,
        attack: 0.05,
        release: 0.2,
        tone: { wave: 'triangle', freq: 410, glide: [0.85, 1.12, 1.02] },
        filter: { type: 'bandpass', freq: 1100, q: 1.6 },
        pitch: [0.85, 1.25],
      },
      interval: [6, 19],
      burst: [1, 2],
      gap: [0.8, 1.3],
      level: 0.11,
      spread: 0.7,
    },
    0.5,
    0.2,
  ),
  own(
    'hub_gallery',
    0.6,
    'glass_air',
    {
      kind: 'noiseBed',
      color: 'pink',
      filters: [{ type: 'bandpass', freq: 2100, q: 12 }],
      level: 0.9,
      sweep: { rate: 0.03, depth: 260 },
      amp: { rate: 0.05, depth: 0.6 },
    },
    0.7,
    0.2,
  ),
  // --- Bloom Gallery: petals on slow motors under ultraviolet tubes ----------------------------------
  own(
    'bloom_gallery',
    0.65,
    'petal_motor',
    {
      kind: 'grains',
      grain: {
        dur: 3.6,
        attack: 0.8,
        release: 1.6,
        tone: { wave: 'triangle', freq: 128, detune: 11, glide: [0.8, 1, 1.03], level: 0.7 },
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 900, q: 3 }, sweep: 1.6, level: 0.4 },
        pitch: [0.85, 1.2],
      },
      interval: [9, 24],
      level: 0.13,
      spread: 0.7,
    },
    0.6,
    0.15,
  ),
  own(
    'bloom_gallery',
    0.6,
    'uv_fizz',
    {
      kind: 'noiseBed',
      color: 'white',
      filters: [
        { type: 'bandpass', freq: 7200, q: 6 },
        { type: 'highpass', freq: 3000, q: 0.6 },
      ],
      level: 0.4,
      amp: { rate: 0.5, depth: 0.5 },
    },
    0.3,
  ),
  // --- Triptych Monolith: something behind the panels, and it is patient ------------------------------
  own(
    'triptych_monolith',
    0.7,
    'panel_knock',
    {
      kind: 'grains',
      grain: {
        dur: 0.4,
        attack: 0.002,
        release: 0.37,
        tone: { wave: 'sine', freq: 88, glide: [1.2, 0.9] },
        noise: { color: 'brown', filter: { type: 'lowpass', freq: 520, q: 1 }, level: 0.8 },
        pitch: [0.92, 1.06],
      },
      interval: [14, 38],
      burst: [1, 3],
      gap: [0.5, 1.9],
      level: 0.24,
      spread: 0.6,
    },
    0.85,
    0.25,
  ),
  own(
    'triptych_monolith',
    0.6,
    'slab_hum',
    {
      kind: 'fm',
      carrier: 58,
      ratio: 2.76,
      index: 0.35,
      filters: [{ type: 'lowpass', freq: 520, q: 0.8 }],
      level: 0.09,
      amp: { rate: 0.04, depth: 0.7 },
    },
    0.7,
  ),
  // --- Polarized Prism: beams switching, slats turning --------------------------------------------------
  own(
    'polarized_prism',
    0.65,
    'beam_switch',
    {
      kind: 'grains',
      grain: {
        dur: 0.5,
        attack: 0.002,
        release: 0.45,
        tone: { wave: 'triangle', freq: 1380, glide: [1.7, 1, 0.98], level: 0.5 },
        noise: { color: 'white', filter: { type: 'bandpass', freq: 6200, q: 4 }, sweep: 0.6, level: 0.5 },
        pitch: [0.7, 1.35],
      },
      interval: [3, 12],
      level: 0.08,
      spread: 1,
    },
    0.7,
    0.4,
  ),
  own(
    'polarized_prism',
    0.55,
    'polariser_slats',
    {
      kind: 'grains',
      grain: {
        dur: 0.05,
        attack: 0.001,
        release: 0.045,
        noise: { color: 'white', filter: { type: 'bandpass', freq: 2700, q: 5 } },
        pitch: [0.8, 1.2],
      },
      interval: [7, 20],
      burst: [6, 14],
      gap: [0.04, 0.09],
      level: 0.15,
      spread: 0.4,
    },
    0.45,
    0.1,
  ),
  // --- Outpost IV: tubes behind white panels and somebody folding paper ----------------------------------
  own(
    'hub_bleach',
    0.6,
    'panel_light_hush',
    {
      kind: 'noiseBed',
      color: 'white',
      filters: [
        { type: 'highpass', freq: 2400, q: 0.5 },
        { type: 'lowpass', freq: 7000, q: 0.5 },
      ],
      level: 0.1,
      amp: { rate: 0.06, depth: 0.3 },
    },
    0.1,
  ),
  own(
    'hub_bleach',
    0.6,
    'paper_fold',
    {
      kind: 'grains',
      grain: {
        dur: 0.36,
        attack: 0.05,
        release: 0.26,
        noise: { color: 'white', filter: { type: 'bandpass', freq: 3100, q: 1.1 }, sweep: 1.7 },
        pitch: [0.8, 1.3],
      },
      interval: [5, 17],
      burst: [1, 4],
      gap: [0.3, 0.8],
      level: 0.13,
      spread: 0.6,
    },
    0.15,
  ),
  // --- White Void: the ear with nothing to do, and one door ---------------------------------------------
  own(
    'white_void',
    0.55,
    'inner_ear',
    {
      kind: 'drone',
      wave: 'sine',
      freqs: [38, 6120],
      detune: 3,
      filters: [],
      level: 0.035,
      amp: { rate: 0.08, depth: 0.5 },
    },
    0,
  ),
  own(
    'white_void',
    0.7,
    'door_nowhere',
    {
      kind: 'grains',
      grain: {
        dur: 0.6,
        attack: 0.002,
        release: 0.56,
        tone: { wave: 'sine', freq: 74, glide: [1.3, 0.85] },
        noise: { color: 'pink', filter: { type: 'lowpass', freq: 1400, q: 0.8 }, sweep: 0.5 },
        pitch: [0.94, 1.05],
      },
      interval: [28, 70],
      level: 0.2,
      spread: 0.9,
    },
    1,
    0.1,
  ),
  // --- Schematic Vellum: a pen that has not been told to stop --------------------------------------------
  own(
    'schematic_vellum',
    0.7,
    'plotter_pen',
    {
      kind: 'grains',
      grain: {
        dur: 0.42,
        attack: 0.02,
        release: 0.1,
        tone: { wave: 'square', freq: 300, glide: [1, 1.18, 0.9], level: 0.16 },
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 4300, q: 2.4 }, sweep: 1.25 },
        pitch: [0.7, 1.5],
      },
      interval: [1.6, 7],
      burst: [2, 6],
      gap: [0.35, 0.7],
      level: 0.11,
      spread: 0.5,
    },
    0.2,
    0.05,
  ),
  own(
    'schematic_vellum',
    0.5,
    'sheet_drift',
    {
      kind: 'noiseBed',
      color: 'pink',
      filters: [{ type: 'bandpass', freq: 1700, q: 1.4 }],
      level: 0.22,
      sweep: { rate: 0.04, depth: 600 },
      amp: { rate: 0.07, depth: 0.9 },
    },
    0.25,
  ),
  // --- Frost Monolith: ice under tension, valves letting go ------------------------------------------------
  own(
    'frost_monolith',
    0.7,
    'ice_crack',
    {
      kind: 'grains',
      grain: {
        dur: 0.9,
        attack: 0.001,
        release: 0.85,
        tone: { wave: 'sine', freq: 620, glide: [2.6, 0.7, 0.45], level: 0.6 },
        noise: { color: 'white', filter: { type: 'bandpass', freq: 3600, q: 1.8 }, sweep: 0.3 },
        pitch: [0.55, 1.4],
      },
      interval: [6, 22],
      burst: [1, 3],
      gap: [0.08, 0.5],
      level: 0.17,
      spread: 0.9,
    },
    0.85,
    0.35,
  ),
  own(
    'frost_monolith',
    0.55,
    'cryo_valve',
    {
      kind: 'noiseBed',
      color: 'white',
      filters: [{ type: 'bandpass', freq: 5600, q: 1.6 }],
      level: 0.26,
      amp: { rate: 0.09, depth: 1, shape: 'square', smooth: 0.8 },
      sweep: { rate: 0.09, depth: 900 },
    },
    0.45,
  ),
  // --- Outpost V: a mast that answers one beat late ----------------------------------------------------------
  own(
    'hub_collapse',
    0.6,
    'late_reply',
    {
      kind: 'grains',
      grain: {
        dur: 0.16,
        attack: 0.004,
        release: 0.12,
        babble: {
          syllables: [1, 2],
          formants: [
            [520, 1480, 2500],
            [380, 1900, 2600],
          ],
        },
        filter: { type: 'bandpass', freq: 1500, q: 2.4 },
        pitch: [0.85, 1.1],
      },
      interval: [5, 15],
      burst: [2, 5],
      gap: [0.22, 0.4],
      level: 0.2,
      spread: 0.6,
    },
    0.5,
    0.9,
  ),
  own(
    'hub_collapse',
    0.6,
    'carrier_drift',
    {
      kind: 'drone',
      wave: 'triangle',
      freqs: [118, 121.4],
      detune: 14,
      filters: [{ type: 'bandpass', freq: 420, q: 1.2 }],
      level: 0.11,
      vibrato: { rate: 0.07, depth: 45 },
      amp: { rate: 0.05, depth: 0.6 },
    },
    0.35,
    0.2,
  ),
  // --- Splintered Web: cables being pulled from far away --------------------------------------------------------
  own(
    'splintered_web',
    0.7,
    'cable_pull',
    {
      kind: 'grains',
      grain: {
        dur: 2.2,
        attack: 0.003,
        release: 2.1,
        tone: { wave: 'sawtooth', freq: 72, detune: 7, glide: [1.09, 1, 0.99] },
        filter: { type: 'lowpass', freq: 900, q: 2.2 },
        pitch: [0.6, 1.5],
      },
      interval: [5, 18],
      level: 0.14,
      spread: 1,
    },
    0.75,
    0.4,
  ),
  own(
    'splintered_web',
    0.55,
    'glass_settle',
    {
      kind: 'noiseBed',
      color: 'sparse',
      filters: [
        { type: 'bandpass', freq: 6800, q: 3 },
        { type: 'highpass', freq: 3000, q: 0.7 },
      ],
      level: 1.3,
      amp: { rate: 0.06, depth: 0.9 },
    },
    0.6,
    0.3,
  ),
  // --- Astrolabe Abyss: teeth of a wheel too large to see ----------------------------------------------------------
  own(
    'astrolabe_abyss',
    0.7,
    'dial_tooth',
    {
      kind: 'grains',
      grain: {
        dur: 1.6,
        attack: 0.001,
        release: 1.55,
        tone: { wave: 'triangle', freq: 196, detune: 23, glide: [1.02, 1], level: 0.5 },
        noise: { color: 'brown', filter: { type: 'bandpass', freq: 700, q: 2 }, level: 0.9 },
        pitch: [0.82, 1.08],
      },
      interval: [4, 11],
      level: 0.15,
      spread: 0.5,
    },
    0.9,
    0.3,
  ),
  own(
    'astrolabe_abyss',
    0.6,
    'orbit_wash',
    {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'bandpass', freq: 260, q: 3.5 }],
      level: 0.6,
      sweep: { rate: 0.025, depth: 150 },
      amp: { rate: 0.05, depth: 0.7 },
    },
    0.7,
  ),
  // --- Synaptic Cortex: small discharges, and speech with the words taken out ------------------------------------------
  own(
    'synaptic_cortex',
    0.7,
    'synapse_patter',
    {
      kind: 'grains',
      grain: {
        dur: 0.035,
        attack: 0.001,
        release: 0.032,
        tone: { wave: 'sine', freq: 1900, glide: [1.5, 0.8] },
        pitch: [0.5, 1.7],
      },
      interval: [0.7, 3.4],
      burst: [3, 11],
      gap: [0.02, 0.16],
      level: 0.1,
      spread: 1,
    },
    0.5,
    0.55,
  ),
  own(
    'synaptic_cortex',
    0.55,
    'thought_murmur',
    {
      kind: 'grains',
      grain: {
        dur: 2.6,
        attack: 0.5,
        release: 0.9,
        babble: {
          syllables: [6, 12],
          formants: [
            [560, 1040, 2350],
            [340, 1820, 2500],
            [430, 960, 2300],
          ],
        },
        filter: { type: 'lowpass', freq: 780, q: 0.9 },
        pitch: [0.62, 0.8],
      },
      interval: [8, 22],
      level: 0.2,
      spread: 0.8,
    },
    0.75,
    0.2,
  ),
  // --- The last map: it rains indoors, and a chair is moved now and then --------------------------------------------------
  own(
    'wet_room_finale',
    0.9,
    'indoor_rain',
    {
      kind: 'noiseBed',
      color: 'crackle',
      filters: [
        { type: 'bandpass', freq: 2300, q: 0.6 },
        { type: 'lowpass', freq: 6500, q: 0.5 },
      ],
      level: 1.05,
      amp: { rate: 0.04, depth: 0.25 },
    },
    0.75,
  ),
  own(
    'wet_room_finale',
    0.7,
    'empty_chair',
    {
      kind: 'grains',
      grain: {
        dur: 0.8,
        attack: 0.06,
        release: 0.4,
        tone: { wave: 'sawtooth', freq: 132, glide: [1, 1.32, 1.1, 1.24] },
        filter: { type: 'bandpass', freq: 880, q: 4 },
        pitch: [0.9, 1.1],
      },
      interval: [24, 60],
      level: 0.09,
      spread: 0.2,
    },
    0.8,
    0.1,
  ),
];

/** How much of a shared layer a place keeps. 1 everywhere without an entry. */
export function placeKeep(place: string | undefined, layer: Pick<LayerDef, 'tags' | 'reactsTo'>): number {
  if (layer.tags.includes('rain') && !hearsRain(place)) return 0;
  const bed = place === undefined ? undefined : PLACE_BEDS[place];
  if (!bed || layer.reactsTo !== undefined) return 1;
  return layer.tags.some((tag) => bed.without.includes(tag)) ? 0 : bed.keep;
}
