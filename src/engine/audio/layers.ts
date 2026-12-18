/**
 * Ambience layer table: pure data and pure functions, importable in Node tests (no tone, no DOM).
 * Every layer is a small synthesis recipe the engine builds from noise, oscillators and filters.
 * Nothing here is music: no notes in sequence, no chords, no transport, no beat.
 */
import type { Theme, Zone } from '../../sim/level/schema';
import { ZONES } from '../../sim/level/schema';
import type { AudioMix } from './api';
import { clamp01 } from './spatial';

export type NoiseColor = 'white' | 'pink' | 'brown' | 'crackle' | 'sparse';
export type FilterKind = 'lowpass' | 'highpass' | 'bandpass' | 'notch' | 'peaking';

export interface FilterDef {
  type: FilterKind;
  freq: number;
  q?: number;
  /** dB, peaking only. */
  gain?: number;
}

/** Low-frequency modulator. `depth` unit depends on the target (gain fraction, Hz or cents). */
export interface Lfo {
  rate: number;
  depth: number;
  shape?: 'sine' | 'triangle' | 'square';
  /** Optional low-pass (Hz) on the modulator, rounds a square gate into a slow on/off cycle. */
  smooth?: number;
}

/** A short sound event built from a tone and/or a filtered noise burst under one envelope. */
export interface GrainDef {
  /** Seconds including attack and release. */
  dur: number;
  attack: number;
  release: number;
  tone?: {
    wave: OscillatorType;
    freq: number;
    /** Frequency multipliers spread evenly across the grain (a glide, never a note sequence). */
    glide?: number[];
    /** Second oscillator detuned by this many cents. */
    detune?: number;
    level?: number;
  };
  noise?: {
    color: Exclude<NoiseColor, 'crackle' | 'sparse'>;
    filter: FilterDef;
    /** End frequency multiplier of the noise filter across the grain. */
    sweep?: number;
    level?: number;
  };
  /** Unintelligible speech texture: formant band-passes on noise, chopped into syllables. */
  babble?: { syllables: [number, number]; formants: number[][] };
  /** Filter on the whole grain. */
  filter?: FilterDef;
  /** Random pitch multiplier range per grain. */
  pitch?: [number, number];
}

export type Recipe =
  | {
      kind: 'noiseBed';
      color: NoiseColor;
      filters: FilterDef[];
      level: number;
      /** Amplitude LFO, depth as a gain fraction 0..1. */
      amp?: Lfo;
      /** Sweep LFO on the first filter's frequency, depth in Hz. */
      sweep?: Lfo;
    }
  | {
      kind: 'drone';
      wave: OscillatorType;
      /** Steady partials of one hum (mains harmonics, a motor), never a chord progression. */
      freqs: number[];
      /** Cents of spread between paired detuned oscillators. */
      detune: number;
      filters: FilterDef[];
      level: number;
      amp?: Lfo;
      /** Vibrato LFO, depth in cents. */
      vibrato?: Lfo;
    }
  | {
      kind: 'fm';
      carrier: number;
      ratio: number;
      /** Modulation index (deviation = index * modulator frequency). */
      index: number;
      filters: FilterDef[];
      level: number;
      amp?: Lfo;
      /** LFO on the index, depth as an index fraction. */
      indexLfo?: Lfo;
    }
  | {
      kind: 'grains';
      grain: GrainDef;
      /** Seconds between grain events, random in range. */
      interval: [number, number];
      /** Grains per event and the gap between them, for knocks, rattles and wipers. */
      burst?: [number, number];
      gap?: [number, number];
      level: number;
      /** Random stereo spread per grain, 0..1. */
      spread?: number;
    };

export type Reactive = 'combat' | 'compliance' | 'friction' | 'depth';

export interface LayerDef {
  id: string;
  tags: string[];
  /** Base gain per zone, 0..1. */
  zones: Partial<Record<Zone, number>>;
  recipe: Recipe;
  /** Send levels 0..1 to the shared reverb and delay. */
  reverb: number;
  delay: number;
  /** Placed at a fixed world bearing (`bearing`, radians from east toward south) and panned with the camera. */
  positional?: boolean;
  bearing?: number;
  reactsTo?: Reactive;
}

/** Per-zone reverb character, cross-faded by zone weight. */
export interface ZoneCharacter {
  /** Wet level into the long dark hall. */
  hall: number;
  /** Wet level into the short boxy room. */
  room: number;
  /** Hall pre-delay, seconds. */
  preDelay: number;
  /** dB of metallic resonance (peaking boost) ahead of the hall. */
  metal: number;
  /** Delay return level. */
  delay: number;
  /** Pitch multiplier for drips and small plinks. */
  plink: number;
}

export const ZONE_CHARACTER: Record<Zone, ZoneCharacter> = {
  street: { hall: 1, room: 0.08, preDelay: 0.045, metal: 0, delay: 0.55, plink: 1 },
  alley: { hall: 0.8, room: 0.3, preDelay: 0.02, metal: 2, delay: 0.6, plink: 1.1 },
  tenement: { hall: 0.35, room: 0.65, preDelay: 0.012, metal: 0, delay: 0.3, plink: 0.9 },
  foundry: { hall: 0.9, room: 0.2, preDelay: 0.03, metal: 4, delay: 0.4, plink: 0.8 },
  vault: { hall: 1, room: 0, preDelay: 0.065, metal: 9, delay: 0.5, plink: 1.35 },
  flooded: { hall: 1, room: 0.1, preDelay: 0.05, metal: 3, delay: 0.9, plink: 0.75 },
  breakroom: { hall: 0.1, room: 1, preDelay: 0.004, metal: 0, delay: 0.12, plink: 1.2 },
  shaft: { hall: 1, room: 0, preDelay: 0.085, metal: 7, delay: 0.7, plink: 1.25 },
};

/** Zone heard when the mix carries no zone weights (before the first room is known). */
export const THEME_ZONE: Record<Theme, Zone> = {
  reference: 'street',
  hub: 'breakroom',
  tenement: 'tenement',
  foundry: 'foundry',
  stacks: 'vault',
  hangar: 'flooded',
};

/** Engine tuning: every mixing number in one place. */
export const AUDIO_TUNING = {
  /** Most ambience layers running at once (CPU). */
  maxLayers: 18,
  /** Seconds: time constant of layer gain smoothing. */
  layerTau: 1.6,
  /** Seconds: time constant of zone reverb character changes. */
  zoneTau: 2.5,
  /** Below this smoothed gain a layer counts as silent and may be stopped. */
  silent: 0.0015,
  /** Above this smoothed gain a layer counts as audible for debug(). */
  audible: 0.01,
  /** Ambience bus level before the ambience volume: sits clearly below effects. */
  ambienceLevel: 0.22,
  /** Effects bus level before the effects volume. */
  effectsLevel: 0.55,
  /** Ambience gain while a menu is open. */
  menuDuck: 0.6,
  /** Master limiter threshold, dB. */
  limiterDb: -3,
  /** Delay line times (s) left and right, feedback, loop low-pass (Hz), wobble (s, Hz). */
  delay: { left: 0.43, right: 0.51, feedback: 0.38, lowpass: 2300, wobble: 0.004, wobbleRate: 0.13 },
  /** Hall and room impulse responses: seconds, high-frequency damping. */
  hall: { seconds: 4.2, damping: 0.9 },
  room: { seconds: 0.55, damping: 0.5 },
  /** Positional light voices. */
  lightVoices: 6,
  lightRadius: 16,
  /** Seconds between re-assignments of light voices to the nearest lights. */
  lightReassign: 0.25,
  /** One-shot voice pool and per-call caps. */
  oneShotVoices: 28,
  maxPlaysPerHandle: 16,
  maxDistance: 30,
  /** Depth (floors) at which depth-reactive layers reach full level. */
  fullDepth: 12,
} as const;

const all = (g: number): Partial<Record<Zone, number>> =>
  Object.fromEntries(ZONES.map((z) => [z, g])) as Partial<Record<Zone, number>>;

const FORMANTS = [
  [700, 1220, 2600],
  [400, 2000, 2550],
  [300, 870, 2250],
  [640, 1190, 2390],
  [490, 1350, 1690],
];

export const LAYERS: readonly LayerDef[] = [
  // --- weather -----------------------------------------------------------------------------
  {
    id: 'rain_far',
    tags: ['weather', 'rain', 'bed'],
    zones: {
      street: 0.9,
      alley: 0.8,
      tenement: 0.35,
      foundry: 0.3,
      vault: 0.1,
      flooded: 0.5,
      breakroom: 0.15,
      shaft: 0.3,
    },
    recipe: {
      kind: 'noiseBed',
      color: 'pink',
      filters: [
        { type: 'lowpass', freq: 1900, q: 0.4 },
        { type: 'highpass', freq: 180, q: 0.5 },
      ],
      level: 0.37,
      amp: { rate: 0.045, depth: 0.3 },
    },
    reverb: 0.25,
    delay: 0,
  },
  {
    id: 'rain_asphalt',
    tags: ['weather', 'rain', 'close'],
    zones: { street: 0.8, alley: 0.65, flooded: 0.3, tenement: 0.1 },
    recipe: {
      kind: 'noiseBed',
      color: 'crackle',
      filters: [{ type: 'bandpass', freq: 3200, q: 0.7 }],
      level: 1.1,
      amp: { rate: 0.11, depth: 0.2 },
    },
    reverb: 0.1,
    delay: 0,
  },
  {
    id: 'rain_sheet_metal',
    tags: ['weather', 'rain', 'metal'],
    zones: { alley: 0.7, foundry: 0.4, shaft: 0.5, street: 0.3, tenement: 0.2 },
    recipe: {
      kind: 'noiseBed',
      color: 'sparse',
      filters: [
        { type: 'bandpass', freq: 5200, q: 2 },
        { type: 'peaking', freq: 2400, q: 6, gain: 8 },
      ],
      level: 2,
      amp: { rate: 0.07, depth: 0.35 },
    },
    reverb: 0.35,
    delay: 0.1,
  },
  {
    id: 'rain_on_glass',
    tags: ['weather', 'rain', 'interior'],
    zones: { breakroom: 0.6, tenement: 0.5, vault: 0.05 },
    recipe: {
      kind: 'noiseBed',
      color: 'crackle',
      filters: [
        { type: 'highpass', freq: 1500, q: 0.5 },
        { type: 'lowpass', freq: 5200, q: 0.5 },
      ],
      level: 1,
      amp: { rate: 0.06, depth: 0.4 },
    },
    reverb: 0.05,
    delay: 0,
  },
  {
    id: 'gutter_trickle',
    tags: ['weather', 'water'],
    zones: { alley: 0.7, street: 0.4, flooded: 0.6, tenement: 0.3, shaft: 0.2 },
    recipe: {
      kind: 'noiseBed',
      color: 'white',
      filters: [{ type: 'bandpass', freq: 950, q: 4 }],
      level: 0.45,
      sweep: { rate: 3.3, depth: 320, shape: 'triangle' },
      amp: { rate: 0.31, depth: 0.5 },
    },
    reverb: 0.3,
    delay: 0.1,
  },
  {
    id: 'drips',
    tags: ['water', 'plink'],
    zones: { alley: 0.5, vault: 0.8, flooded: 0.8, shaft: 0.7, tenement: 0.4, foundry: 0.2, street: 0.15 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.09,
        attack: 0.002,
        release: 0.08,
        tone: { wave: 'sine', freq: 1150, glide: [1, 1.7] },
        pitch: [0.7, 1.45],
      },
      interval: [0.35, 2.4],
      level: 0.16,
      spread: 0.8,
    },
    reverb: 0.6,
    delay: 0.75,
  },
  {
    id: 'wind_gantry',
    tags: ['weather', 'wind'],
    zones: { street: 0.5, shaft: 0.8, foundry: 0.3, alley: 0.3, flooded: 0.3 },
    recipe: {
      kind: 'noiseBed',
      color: 'pink',
      filters: [{ type: 'bandpass', freq: 430, q: 7 }],
      level: 1,
      sweep: { rate: 0.07, depth: 190 },
      amp: { rate: 0.09, depth: 0.65 },
    },
    reverb: 0.5,
    delay: 0.15,
  },
  {
    id: 'flood_lapping',
    tags: ['water'],
    zones: { flooded: 0.75, shaft: 0.2, vault: 0.15 },
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'bandpass', freq: 420, q: 2 }],
      level: 0.5,
      sweep: { rate: 0.21, depth: 130 },
      amp: { rate: 0.35, depth: 0.7 },
    },
    reverb: 0.4,
    delay: 0.2,
  },
  // --- the city far away ----------------------------------------------------------------------
  {
    id: 'foghorn',
    tags: ['distant', 'harbour'],
    zones: { street: 0.7, alley: 0.5, flooded: 0.6, shaft: 0.3, tenement: 0.2 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 4.8,
        attack: 1.2,
        release: 2.6,
        tone: { wave: 'sawtooth', freq: 82, detune: 14, glide: [0.98, 1, 0.99] },
        filter: { type: 'lowpass', freq: 380, q: 0.8 },
      },
      interval: [40, 90],
      level: 0.16,
    },
    reverb: 0.8,
    delay: 0.45,
    positional: true,
    bearing: -1.9,
  },
  {
    id: 'traffic_wash',
    tags: ['distant', 'city'],
    zones: { street: 0.7, alley: 0.4, tenement: 0.3, breakroom: 0.08 },
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 380, q: 0.6 }],
      level: 0.26,
      sweep: { rate: 0.02, depth: 120 },
      amp: { rate: 0.03, depth: 0.5 },
    },
    reverb: 0.3,
    delay: 0,
  },
  {
    id: 'maglev_pass',
    tags: ['distant', 'city', 'machine'],
    zones: { street: 0.5, shaft: 0.4, alley: 0.3 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 7,
        attack: 3,
        release: 3.5,
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 650, q: 1.2 }, sweep: 1.9 },
        tone: { wave: 'sine', freq: 55, glide: [0.92, 1.08], level: 0.6 },
      },
      interval: [25, 60],
      level: 0.22,
      spread: 0.9,
    },
    reverb: 0.6,
    delay: 0.1,
  },
  {
    id: 'sirens_far',
    tags: ['distant', 'city'],
    zones: { street: 0.35, alley: 0.25, tenement: 0.15 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 9,
        attack: 2.5,
        release: 4,
        tone: { wave: 'sine', freq: 640, glide: [1, 1.33, 1.02, 1.3, 1] },
        filter: { type: 'lowpass', freq: 1300, q: 0.5 },
      },
      interval: [30, 80],
      level: 0.05,
      spread: 0.9,
    },
    reverb: 0.9,
    delay: 0.4,
  },
  {
    id: 'pa_announce',
    tags: ['voice', 'texture', 'city'],
    zones: { street: 0.5, alley: 0.3, foundry: 0.3, breakroom: 0.25, vault: 0.2, shaft: 0.2 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 3.2,
        attack: 0.05,
        release: 0.3,
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 1400, q: 1.1 } },
        babble: { syllables: [7, 14], formants: FORMANTS },
        filter: { type: 'highpass', freq: 380, q: 0.7 },
      },
      interval: [22, 55],
      level: 0.95,
    },
    reverb: 0.7,
    delay: 0.8,
    positional: true,
    bearing: 0.6,
  },
  // --- electricity ---------------------------------------------------------------------------
  {
    id: 'mains_hum',
    tags: ['electric', 'hum'],
    zones: { foundry: 0.4, vault: 0.5, tenement: 0.3, breakroom: 0.3, shaft: 0.3 },
    recipe: { kind: 'drone', wave: 'sine', freqs: [50, 100, 150, 250], detune: 2, filters: [], level: 0.13 },
    reverb: 0.1,
    delay: 0,
  },
  {
    id: 'transformer_buzz',
    tags: ['electric', 'buzz'],
    zones: { foundry: 0.5, vault: 0.4, alley: 0.3, shaft: 0.3 },
    recipe: {
      kind: 'drone',
      wave: 'sawtooth',
      freqs: [100],
      detune: 6,
      filters: [
        { type: 'bandpass', freq: 600, q: 3 },
        { type: 'highpass', freq: 200, q: 0.7 },
      ],
      level: 0.25,
      amp: { rate: 0.2, depth: 0.15 },
    },
    reverb: 0.2,
    delay: 0,
  },
  {
    id: 'neon_buzz',
    tags: ['electric', 'buzz', 'light'],
    zones: { street: 0.4, alley: 0.6, tenement: 0.2 },
    recipe: {
      kind: 'drone',
      wave: 'sawtooth',
      freqs: [120],
      detune: 9,
      filters: [
        { type: 'highpass', freq: 900, q: 0.7 },
        { type: 'bandpass', freq: 2400, q: 1 },
      ],
      level: 0.22,
      amp: { rate: 7.3, depth: 0.2 },
    },
    reverb: 0.3,
    delay: 0.05,
  },
  {
    id: 'crt_whine',
    tags: ['electric', 'crt'],
    zones: { tenement: 0.4, breakroom: 0.3, vault: 0.2 },
    recipe: { kind: 'drone', wave: 'sine', freqs: [15625], detune: 3, filters: [], level: 0.01 },
    reverb: 0,
    delay: 0,
  },
  {
    id: 'crt_flyback_ticks',
    tags: ['electric', 'crt', 'plink'],
    zones: { tenement: 0.4, breakroom: 0.3, vault: 0.3 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.006,
        attack: 0.0005,
        release: 0.005,
        noise: { color: 'white', filter: { type: 'highpass', freq: 4200 } },
      },
      interval: [0.3, 3],
      level: 0.2,
      spread: 0.5,
    },
    reverb: 0.2,
    delay: 0.1,
  },
  {
    id: 'ballast_hum',
    tags: ['electric', 'light', 'interior'],
    zones: { breakroom: 0.9, tenement: 0.3, vault: 0.2 },
    recipe: {
      kind: 'drone',
      wave: 'sawtooth',
      freqs: [120, 240],
      detune: 4,
      filters: [
        { type: 'lowpass', freq: 1100, q: 0.7 },
        { type: 'peaking', freq: 360, q: 4, gain: 6 },
      ],
      level: 0.085,
      amp: { rate: 0.13, depth: 0.1 },
    },
    reverb: 0.05,
    delay: 0,
  },
  {
    id: 'cable_sparks',
    tags: ['electric', 'plink'],
    zones: { foundry: 0.3, alley: 0.4, shaft: 0.3, vault: 0.3, flooded: 0.3 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.05,
        attack: 0.001,
        release: 0.045,
        noise: { color: 'white', filter: { type: 'highpass', freq: 3000 } },
      },
      interval: [4, 16],
      burst: [1, 6],
      gap: [0.02, 0.12],
      level: 0.18,
      spread: 0.7,
    },
    reverb: 0.4,
    delay: 0.3,
  },
  {
    id: 'radio_static',
    tags: ['electric', 'radio', 'texture'],
    zones: { tenement: 0.3, vault: 0.4, shaft: 0.2, breakroom: 0.15 },
    recipe: {
      kind: 'noiseBed',
      color: 'white',
      filters: [{ type: 'bandpass', freq: 1900, q: 1.5 }],
      level: 0.32,
      amp: { rate: 0.23, depth: 0.7 },
    },
    reverb: 0.15,
    delay: 0.1,
  },
  {
    id: 'number_blips',
    tags: ['radio', 'texture', 'plink'],
    zones: { vault: 0.3, tenement: 0.2, shaft: 0.25 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.14,
        attack: 0.004,
        release: 0.02,
        tone: { wave: 'sine', freq: 910 },
        pitch: [0.97, 1.03],
      },
      interval: [15, 45],
      burst: [3, 9],
      gap: [0.18, 0.4],
      level: 0.6,
    },
    reverb: 0.4,
    delay: 0.5,
  },
  // --- machinery -----------------------------------------------------------------------------
  {
    id: 'vent_rumble',
    tags: ['machine', 'bed'],
    zones: { tenement: 0.5, foundry: 0.5, vault: 0.6, breakroom: 0.4, shaft: 0.6 },
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 160, q: 0.7 }],
      level: 0.3,
      amp: { rate: 0.04, depth: 0.3 },
    },
    reverb: 0.1,
    delay: 0,
  },
  {
    id: 'steam_hiss',
    tags: ['machine', 'steam'],
    zones: { foundry: 0.6, vault: 0.3, flooded: 0.3, tenement: 0.3 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 1.8,
        attack: 0.04,
        release: 1.2,
        noise: { color: 'white', filter: { type: 'highpass', freq: 2600, q: 0.7 }, sweep: 0.8 },
      },
      interval: [6, 20],
      level: 0.28,
      spread: 0.8,
    },
    reverb: 0.45,
    delay: 0.1,
  },
  {
    id: 'pipe_knocks',
    tags: ['machine', 'metal'],
    zones: { tenement: 0.6, vault: 0.5, shaft: 0.5, foundry: 0.3, flooded: 0.3 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.25,
        attack: 0.002,
        release: 0.24,
        tone: { wave: 'triangle', freq: 140, glide: [1, 0.82] },
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 700, q: 3 }, level: 0.5 },
        pitch: [0.8, 1.25],
      },
      interval: [5, 18],
      burst: [1, 3],
      gap: [0.12, 0.5],
      level: 0.85,
      spread: 0.8,
    },
    reverb: 0.8,
    delay: 0.3,
  },
  {
    id: 'metal_creak',
    tags: ['metal', 'structure'],
    zones: { shaft: 0.7, foundry: 0.5, vault: 0.4, alley: 0.3, flooded: 0.4 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 1.6,
        attack: 0.3,
        release: 0.6,
        tone: { wave: 'sawtooth', freq: 95, glide: [1, 1.15, 0.9] },
        filter: { type: 'bandpass', freq: 900, q: 8 },
        pitch: [0.8, 1.3],
      },
      interval: [8, 25],
      level: 0.45,
      spread: 0.8,
    },
    reverb: 0.7,
    delay: 0.2,
  },
  {
    id: 'chain_rattle',
    tags: ['metal'],
    zones: { shaft: 0.6, foundry: 0.5, vault: 0.3 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.02,
        attack: 0.001,
        release: 0.018,
        noise: { color: 'white', filter: { type: 'bandpass', freq: 3800, q: 3 } },
      },
      interval: [10, 30],
      burst: [6, 16],
      gap: [0.03, 0.09],
      level: 0.3,
      spread: 0.6,
    },
    reverb: 0.6,
    delay: 0.2,
  },
  {
    id: 'slurry_gurgle',
    tags: ['machine', 'water', 'hydraulic'],
    zones: { flooded: 0.8, vault: 0.3, shaft: 0.3, foundry: 0.2 },
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'bandpass', freq: 260, q: 5 }],
      level: 0.7,
      sweep: { rate: 1.7, depth: 90, shape: 'triangle' },
      amp: { rate: 0.6, depth: 0.5 },
    },
    reverb: 0.3,
    delay: 0.1,
  },
  {
    id: 'wiper_blade',
    tags: ['machine', 'failing'],
    zones: { flooded: 0.5, shaft: 0.5 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.28,
        attack: 0.03,
        release: 0.12,
        tone: { wave: 'sawtooth', freq: 310, glide: [1, 0.8], level: 0.4 },
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 1200, q: 2 } },
        filter: { type: 'lowpass', freq: 2200, q: 0.7 },
      },
      interval: [1.8, 3.6],
      burst: [2, 2],
      gap: [0.42, 0.58],
      level: 0.3,
    },
    reverb: 0.5,
    delay: 0.25,
    positional: true,
    bearing: 2.4,
  },
  {
    id: 'elevator_cables',
    tags: ['machine', 'structure'],
    zones: { shaft: 0.6, vault: 0.15 },
    recipe: {
      kind: 'drone',
      wave: 'sawtooth',
      freqs: [41],
      detune: 7,
      filters: [{ type: 'bandpass', freq: 180, q: 4 }],
      level: 0.27,
      amp: { rate: 0.02, depth: 0.8 },
    },
    reverb: 0.5,
    delay: 0.1,
  },
  {
    id: 'vault_resonance',
    tags: ['structure', 'drone'],
    zones: { vault: 0.4, shaft: 0.2 },
    recipe: {
      kind: 'fm',
      carrier: 87,
      ratio: 1.41,
      index: 0.8,
      filters: [{ type: 'lowpass', freq: 400, q: 0.7 }],
      level: 0.07,
      amp: { rate: 0.03, depth: 0.6 },
      indexLfo: { rate: 0.05, depth: 0.5 },
    },
    reverb: 0.6,
    delay: 0,
  },
  {
    id: 'sub_rumble',
    tags: ['structure', 'tectonic'],
    zones: { vault: 0.6, shaft: 0.8, flooded: 0.5, foundry: 0.4, street: 0.2, tenement: 0.2 },
    recipe: {
      kind: 'drone',
      wave: 'sine',
      freqs: [31],
      detune: 140,
      filters: [],
      level: 0.1,
      amp: { rate: 0.05, depth: 0.5 },
    },
    reverb: 0,
    delay: 0,
    reactsTo: 'depth',
  },
  // --- foundry -------------------------------------------------------------------------------
  {
    id: 'furnace_roar',
    tags: ['fire', 'machine', 'bed'],
    zones: { foundry: 0.9, vault: 0.15 },
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 260, q: 1.2 }],
      level: 0.28,
      sweep: { rate: 0.13, depth: 80 },
      amp: { rate: 0.3, depth: 0.4 },
    },
    reverb: 0.3,
    delay: 0,
  },
  {
    id: 'molten_crackle',
    tags: ['fire'],
    zones: { foundry: 0.6 },
    recipe: {
      kind: 'noiseBed',
      color: 'crackle',
      filters: [{ type: 'bandpass', freq: 1400, q: 0.8 }],
      level: 1.4,
      amp: { rate: 2.3, depth: 0.5 },
    },
    reverb: 0.2,
    delay: 0,
  },
  {
    id: 'hammering_far',
    tags: ['metal', 'distant', 'work'],
    zones: { foundry: 0.6, shaft: 0.3, alley: 0.2 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.09,
        attack: 0.001,
        release: 0.085,
        tone: { wave: 'square', freq: 210, level: 0.5 },
        noise: { color: 'white', filter: { type: 'bandpass', freq: 1800, q: 2 } },
        filter: { type: 'lowpass', freq: 2600, q: 0.7 },
        pitch: [0.9, 1.1],
      },
      interval: [3, 12],
      burst: [1, 4],
      gap: [0.35, 0.9],
      level: 0.9,
    },
    reverb: 0.9,
    delay: 0.35,
    positional: true,
    bearing: 0.3,
  },
  // --- the breakroom -------------------------------------------------------------------------
  {
    id: 'vending_compressor',
    tags: ['machine', 'interior'],
    zones: { breakroom: 0.7 },
    recipe: {
      kind: 'drone',
      wave: 'sawtooth',
      freqs: [58, 116],
      detune: 6,
      filters: [{ type: 'lowpass', freq: 320, q: 1 }],
      level: 0.07,
      amp: { rate: 1 / 37, depth: 1, shape: 'square', smooth: 0.6 },
    },
    reverb: 0.05,
    delay: 0,
  },
  {
    id: 'fridge_rattle',
    tags: ['machine', 'interior'],
    zones: { breakroom: 0.5 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.015,
        attack: 0.001,
        release: 0.014,
        noise: { color: 'white', filter: { type: 'bandpass', freq: 1800, q: 2 } },
      },
      interval: [12, 40],
      burst: [8, 30],
      gap: [0.018, 0.03],
      level: 0.14,
    },
    reverb: 0.1,
    delay: 0,
  },
  {
    id: 'wall_clock',
    tags: ['interior', 'plink'],
    zones: { breakroom: 0.4 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 0.012,
        attack: 0.0005,
        release: 0.011,
        tone: { wave: 'sine', freq: 2100, level: 0.4 },
        noise: { color: 'white', filter: { type: 'bandpass', freq: 3500, q: 4 } },
      },
      interval: [0.93, 1.09],
      level: 0.18,
    },
    reverb: 0.15,
    delay: 0,
    positional: true,
    bearing: -0.8,
  },
  {
    id: 'crowd_murmur',
    tags: ['voice', 'texture', 'interior'],
    zones: { breakroom: 0.5, tenement: 0.2 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 1.4,
        attack: 0.1,
        release: 0.3,
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 600, q: 0.8 } },
        babble: { syllables: [3, 7], formants: FORMANTS },
        filter: { type: 'lowpass', freq: 520, q: 0.7 },
        pitch: [0.8, 1.2],
      },
      interval: [0.4, 1.6],
      level: 1.2,
      spread: 0.6,
    },
    reverb: 0.2,
    delay: 0,
  },
  {
    id: 'coffee_gurgle',
    tags: ['machine', 'interior', 'water'],
    zones: { breakroom: 0.4 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 1.2,
        attack: 0.1,
        release: 0.5,
        noise: { color: 'brown', filter: { type: 'bandpass', freq: 480, q: 6 }, sweep: 1.6 },
      },
      interval: [25, 70],
      burst: [2, 5],
      gap: [0.2, 0.5],
      level: 2.5,
    },
    reverb: 0.1,
    delay: 0,
  },
  {
    id: 'neighbour_tv',
    tags: ['voice', 'texture', 'interior'],
    zones: { tenement: 0.45 },
    recipe: {
      kind: 'grains',
      grain: {
        dur: 1.1,
        attack: 0.03,
        release: 0.2,
        noise: { color: 'pink', filter: { type: 'bandpass', freq: 900, q: 0.9 } },
        babble: { syllables: [4, 9], formants: FORMANTS },
        filter: { type: 'lowpass', freq: 750, q: 0.7 },
      },
      interval: [0.3, 1.2],
      level: 1.2,
    },
    reverb: 0.1,
    delay: 0,
    positional: true,
    bearing: 1.2,
  },
  // --- run state -----------------------------------------------------------------------------
  {
    id: 'tape_hiss',
    tags: ['run', 'friction', 'texture'],
    zones: all(0.5),
    recipe: {
      kind: 'noiseBed',
      color: 'white',
      filters: [
        { type: 'highpass', freq: 5000, q: 0.5 },
        { type: 'lowpass', freq: 12000, q: 0.5 },
      ],
      level: 0.14,
      amp: { rate: 0.7, depth: 0.8, shape: 'square', smooth: 8 },
    },
    reverb: 0,
    delay: 0.1,
    reactsTo: 'friction',
  },
  {
    id: 'wrongness',
    tags: ['run', 'friction', 'drone'],
    zones: all(0.4),
    recipe: {
      kind: 'drone',
      wave: 'sine',
      freqs: [61, 122.9, 183.4],
      detune: 18,
      filters: [],
      level: 0.12,
      vibrato: { rate: 0.3, depth: 30 },
    },
    reverb: 0.4,
    delay: 0.3,
    reactsTo: 'friction',
  },
  {
    id: 'shimmer_air',
    tags: ['run', 'compliance', 'air'],
    zones: all(0.4),
    recipe: {
      kind: 'noiseBed',
      color: 'pink',
      filters: [{ type: 'bandpass', freq: 8000, q: 2 }],
      level: 0.8,
      amp: { rate: 0.2, depth: 0.4 },
      sweep: { rate: 0.05, depth: 1500 },
    },
    reverb: 0.6,
    delay: 0.3,
    reactsTo: 'compliance',
  },
  {
    id: 'combat_pressure',
    tags: ['run', 'combat', 'pressure'],
    zones: all(0.7),
    recipe: {
      kind: 'noiseBed',
      color: 'brown',
      filters: [{ type: 'lowpass', freq: 120, q: 1.5 }],
      level: 0.48,
      sweep: { rate: 0.17, depth: 45 },
      amp: { rate: 0.11, depth: 0.3 },
    },
    reverb: 0.1,
    delay: 0,
    reactsTo: 'combat',
  },
];

/** Normalized zone weights of a mix (falls back to the theme's zone when the mix has none). */
export function zoneWeights(mix: AudioMix, fallback: Zone = 'street'): Record<Zone, number> {
  const out = Object.fromEntries(ZONES.map((z) => [z, 0])) as Record<Zone, number>;
  let sum = 0;
  for (const z of ZONES) {
    const w = mix.zones[z] ?? 0;
    if (w > 0) {
      out[z] = w;
      sum += w;
    }
  }
  if (sum <= 1e-6) {
    out[fallback] = 1;
    return out;
  }
  if (sum > 1) for (const z of ZONES) out[z] /= sum;
  return out;
}

/** Zone reverb character blended by zone weights. */
export function blendCharacter(weights: Record<Zone, number>): ZoneCharacter {
  const c: ZoneCharacter = { hall: 0, room: 0, preDelay: 0, metal: 0, delay: 0, plink: 0 };
  let sum = 0;
  for (const z of ZONES) {
    const w = weights[z];
    if (w <= 0) continue;
    const zc = ZONE_CHARACTER[z];
    c.hall += zc.hall * w;
    c.room += zc.room * w;
    c.preDelay += zc.preDelay * w;
    c.metal += zc.metal * w;
    c.delay += zc.delay * w;
    c.plink += zc.plink * w;
    sum += w;
  }
  if (sum <= 1e-6) return { ...ZONE_CHARACTER.street };
  c.preDelay /= sum;
  c.metal /= sum;
  c.plink /= sum;
  return c;
}

/** Target gain (0..1) per layer id for a mix. Pure. */
export function layerGains(mix: AudioMix, depth: number, fallback: Zone = 'street'): Record<string, number> {
  const w = zoneWeights(mix, fallback);
  const out: Record<string, number> = {};
  for (const layer of LAYERS) {
    let g = 0;
    for (const z of ZONES) g += w[z] * (layer.zones[z] ?? 0);
    switch (layer.reactsTo) {
      case 'combat':
        g *= clamp01(mix.combat);
        break;
      case 'compliance':
        g *= clamp01(mix.compliance);
        break;
      case 'friction':
        g *= clamp01(mix.friction);
        break;
      case 'depth':
        g *= 0.35 + 0.65 * clamp01(depth / AUDIO_TUNING.fullDepth);
        break;
      default:
        break;
    }
    // Fighting pushes the quiet world a little back; friction nudges everything off-true.
    if (layer.reactsTo === undefined) g *= 1 - 0.25 * clamp01(mix.combat);
    out[layer.id] = clamp01(g);
  }
  return out;
}

/** The layer ids that should run for these targets: loudest first, capped. */
export function chooseRunning(
  targets: Record<string, number>,
  max: number = AUDIO_TUNING.maxLayers,
): string[] {
  return Object.entries(targets)
    .filter(([, g]) => g > 0.002)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, max)
    .map(([id]) => id);
}
