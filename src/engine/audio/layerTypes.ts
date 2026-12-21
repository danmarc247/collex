/** Shapes of an ambience layer and its synthesis recipe. Types only. */
import type { Zone } from '../../shared/worldVocab';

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
  /** Rounds the gate: its edges are as soft as after a low-pass at this frequency (Hz). Needs shape `square`. */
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
  /** Gain in single places (tileset ids), on top of `zones`. */
  places?: Readonly<Record<string, number>>;
  recipe: Recipe;
  /** Send levels 0..1 to the shared reverb and delay. */
  reverb: number;
  delay: number;
  /** Placed at a fixed world bearing (`bearing`, radians from east toward south) and panned with the camera. */
  positional?: boolean;
  bearing?: number;
  reactsTo?: Reactive;
}
