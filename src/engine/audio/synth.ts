/**
 * Pure sample generators: noise loops, impulse responses and one-shot rendering.
 * No Web Audio here, so all of it runs in Node tests. Randomness is seeded.
 */
import type { FilterDef, NoiseColor } from './layers';
import type { NoiseSpec, SoundDef } from './sounds';
import { zzfxArray } from './sounds';
import { mulberry32 } from './spatial';

/** Fills `out` with seeded noise of a colour, normalized to peak about 0.9. */
export function fillNoise(
  out: Float32Array,
  color: NoiseColor,
  seed: number,
  sampleRate = 44100,
): Float32Array {
  const rnd = mulberry32(seed);
  const len = out.length;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let last = 0;
  // Impulse density (per second) for crackle (rain on asphalt, fire) and sparse (drops on metal).
  const density = color === 'crackle' ? 900 : 70;
  for (let i = 0; i < len; i++) {
    const w = rnd() * 2 - 1;
    switch (color) {
      case 'white':
        out[i] = w;
        break;
      case 'pink': {
        // Paul Kellet's economy pink filter.
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
        break;
      }
      case 'brown':
        last = (last + 0.02 * w) / 1.02;
        out[i] = last;
        break;
      case 'crackle':
      case 'sparse': {
        // Sparse impulses with random sign and size, each a few samples long.
        const hit = rnd() < density / sampleRate;
        if (hit) {
          const amp = (rnd() * 2 - 1) * (0.2 + 0.8 * rnd() ** 2);
          const n = 2 + Math.floor(rnd() * 6);
          for (let k = 0; k < n && i + k < len; k++) out[i + k] = (out[i + k] ?? 0) + amp * (1 - k / n);
        }
        break;
      }
    }
  }
  // Remove DC and normalize.
  let mean = 0;
  for (let i = 0; i < len; i++) mean += out[i] ?? 0;
  mean /= Math.max(1, len);
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const v = (out[i] ?? 0) - mean;
    out[i] = v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  if (peak > 0) for (let i = 0; i < len; i++) out[i] = ((out[i] ?? 0) / peak) * 0.9;
  // Short crossfade so the loop point does not click.
  const fade = Math.min(256, len >> 2);
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    const head = out[i] ?? 0;
    const tail = out[len - fade + i] ?? 0;
    out[len - fade + i] = tail * (1 - t) + head * t;
  }
  return out;
}

/**
 * Stereo impulse response: decaying noise with frequency-dependent decay (a one-pole low-pass
 * whose cutoff falls over time) and a few early reflections. `damping` 0..1 darkens the tail.
 */
export function impulseResponse(
  sampleRate: number,
  seconds: number,
  damping: number,
  seed: number,
): [Float32Array, Float32Array] {
  const len = Math.max(1, Math.floor(sampleRate * seconds));
  const rnd = mulberry32(seed);
  const chans: [Float32Array, Float32Array] = [new Float32Array(len), new Float32Array(len)];
  const decay = 6.9 / seconds; // -60 dB at `seconds`
  for (const ch of chans) {
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-decay * t);
      // Cutoff coefficient: bright at the start, dark later.
      const k = Math.max(0.02, 0.9 * Math.exp(-damping * 3 * t)) * (1 - damping * 0.6);
      lp += k * (rnd() * 2 - 1 - lp);
      ch[i] = lp * env;
    }
    // Early reflections.
    for (let r = 0; r < 8; r++) {
      const at = Math.floor(sampleRate * (0.005 + rnd() * Math.min(0.08, seconds * 0.15)));
      if (at < len) ch[at] = (ch[at] ?? 0) + (rnd() * 2 - 1) * 0.5 * Math.exp(-decay * (at / sampleRate));
    }
  }
  // Normalize energy so hall and room sends feel alike in level.
  let energy = 0;
  for (const ch of chans) for (let i = 0; i < len; i++) energy += (ch[i] ?? 0) ** 2;
  const g = energy > 0 ? 1 / Math.sqrt(energy / 2) : 1;
  for (const ch of chans) for (let i = 0; i < len; i++) ch[i] = (ch[i] ?? 0) * g * 0.5;
  return chans;
}

/** RBJ biquad coefficients for a filter at `freq` Hz. */
function coeffs(f: FilterDef, freq: number, sampleRate: number): [number, number, number, number, number] {
  const w = (2 * Math.PI * Math.min(freq, sampleRate * 0.45)) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * (f.q ?? Math.SQRT1_2));
  let b0: number;
  let b1: number;
  let b2: number;
  const a0 = 1 + alpha;
  switch (f.type) {
    case 'lowpass':
      b0 = (1 - cos) / 2;
      b1 = 1 - cos;
      b2 = b0;
      break;
    case 'highpass':
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = b0;
      break;
    case 'notch':
      b0 = 1;
      b1 = -2 * cos;
      b2 = 1;
      break;
    default:
      // bandpass (constant 0 dB peak); peaking is approximated by bandpass in offline rendering.
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      break;
  }
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * cos) / a0, (1 - alpha) / a0];
}

/** Renders one filtered noise burst. Pure. */
export function renderNoise(spec: NoiseSpec, sampleRate: number, seed: number): Float32Array {
  const len = Math.max(1, Math.floor(spec.dur * sampleRate));
  const src = fillNoise(new Float32Array(len), spec.color, seed, sampleRate);
  const out = new Float32Array(len);
  const a = Math.max(1, spec.attack * sampleRate);
  const r = Math.max(1, spec.release * sampleRate);
  const sweep = spec.sweep ?? 1;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let c = coeffs(spec.filter, spec.filter.freq, sampleRate);
  for (let i = 0; i < len; i++) {
    if ((i & 31) === 0 && sweep !== 1)
      c = coeffs(spec.filter, spec.filter.freq * sweep ** (i / len), sampleRate);
    const x = src[i] ?? 0;
    const y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    let env = i < a ? i / a : 1;
    const left = len - i;
    if (left < r) env *= (left / r) ** 2;
    if (spec.tremolo) env *= 0.5 + 0.5 * Math.sin((2 * Math.PI * spec.tremolo * i) / sampleRate);
    out[i] = y * env;
  }
  return out;
}

export type BuildSamples = (...p: (number | undefined)[]) => Float32Array | number[];

/**
 * Renders a sound definition into one mono buffer, peak-normalized to 1.
 * zzfx layers need `build` (ZZFX.buildSamples, browser only); without it they are skipped.
 */
export function renderSound(
  def: SoundDef,
  sampleRate: number,
  seed: number,
  build?: BuildSamples,
): Float32Array {
  const parts: { at: number; data: ArrayLike<number>; gain: number }[] = [];
  let k = 0;
  for (const layer of def.layers) {
    k++;
    const at = Math.floor((layer.at ?? 0) * sampleRate);
    const gain = layer.gain ?? 1;
    if ('zzfx' in layer) {
      if (!build) continue;
      parts.push({ at, gain, data: build(...zzfxArray(layer.zzfx)) });
    } else {
      parts.push({ at, gain, data: renderNoise(layer.noise, sampleRate, seed * 31 + k) });
    }
  }
  let len = 1;
  for (const p of parts) len = Math.max(len, p.at + p.data.length);
  const out = new Float32Array(len);
  // Each layer is normalized on its own so `gain` sets the blend, then the sum is normalized.
  for (const p of parts) {
    let peak = 0;
    for (let i = 0; i < p.data.length; i++) peak = Math.max(peak, Math.abs(p.data[i] ?? 0));
    if (peak <= 0) continue;
    const g = p.gain / peak;
    for (let i = 0; i < p.data.length; i++) out[p.at + i] = (out[p.at + i] ?? 0) + (p.data[i] ?? 0) * g;
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i] ?? 0));
  if (peak > 0) for (let i = 0; i < len; i++) out[i] = (out[i] ?? 0) / peak;
  // 2 ms fade out so truncated tails never click.
  const fade = Math.min(len, Math.floor(sampleRate * 0.002));
  for (let i = 0; i < fade; i++) out[len - 1 - i] = (out[len - 1 - i] ?? 0) * (i / fade);
  return out;
}

/** Peak and RMS (linear) of a buffer. */
export function levels(data: ArrayLike<number>): { peak: number; rms: number } {
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const v = data[i] ?? 0;
    const a = Math.abs(v);
    if (a > peak) peak = a;
    sum += v * v;
  }
  return { peak, rms: Math.sqrt(sum / Math.max(1, data.length)) };
}

export const toDb = (v: number) => (v > 0 ? 20 * Math.log10(v) : -Infinity);

/** Transparent below 0.8, soft knee to 1: a last guard after the limiter. */
export function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 2048;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = a < 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
  }
  return c;
}
