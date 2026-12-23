import type { LevelLight } from '../../../shared/worldVocab';
import type { FilterDef } from '../layers';

/** Positional hum/buzz voice of a light kind. Levels are pre-attenuation gains. */
export interface LightHum {
  wave: OscillatorType;
  freq: number;
  /** Second partial (Hz) at half level, 0 for none. */
  partial: number;
  filter: FilterDef;
  level: number;
  /** Arc crackle level on flicker transitions. */
  crackle: number;
  /** Constant crackle (fire). */
  bed: number;
}

export const LIGHT_HUMS: Record<LevelLight['kind'], LightHum> = {
  tube: {
    wave: 'sawtooth',
    freq: 120,
    partial: 240,
    filter: { type: 'bandpass', freq: 1800, q: 0.8 },
    level: 0.06,
    crackle: 0.1,
    bed: 0,
  },
  sign: {
    wave: 'sawtooth',
    freq: 120,
    partial: 360,
    filter: { type: 'bandpass', freq: 3000, q: 0.6 },
    level: 0.07,
    crackle: 0.12,
    bed: 0,
  },
  crt: {
    wave: 'sine',
    freq: 15625,
    partial: 60,
    filter: { type: 'highpass', freq: 40, q: 0.5 },
    level: 0.03,
    crackle: 0.05,
    bed: 0,
  },
  sodium: {
    wave: 'square',
    freq: 100,
    partial: 200,
    filter: { type: 'bandpass', freq: 700, q: 1.2 },
    level: 0.04,
    crackle: 0.08,
    bed: 0,
  },
  flood: {
    wave: 'sawtooth',
    freq: 100,
    partial: 300,
    filter: { type: 'bandpass', freq: 500, q: 1 },
    level: 0.05,
    crackle: 0.08,
    bed: 0,
  },
  emergency: {
    wave: 'square',
    freq: 120,
    partial: 0,
    filter: { type: 'bandpass', freq: 1200, q: 1.5 },
    level: 0.04,
    crackle: 0.06,
    bed: 0,
  },
  barrel_fire: {
    wave: 'sine',
    freq: 40,
    partial: 0,
    filter: { type: 'lowpass', freq: 300, q: 0.7 },
    level: 0.02,
    crackle: 0.05,
    bed: 0.12,
  },
};

/** True if a light gets a positional voice: misbehaving, or a kind that always hums. */
export function lightIsHeard(l: Pick<LevelLight, 'kind' | 'flicker'>): boolean {
  return (
    l.flicker === 'buzz' ||
    l.flicker === 'dying' ||
    l.flicker === 'strobe' ||
    l.kind === 'tube' ||
    l.kind === 'sign' ||
    l.kind === 'crt' ||
    l.kind === 'barrel_fire'
  );
}
