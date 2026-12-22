/** Renders a foley recipe into samples, without WebAudio. */

import { mulberry32 } from '../spatial';
import { HUB_FOLEY_SPECS, type HubFoleyKind } from './foley.data';

function biquadCoeffs(
  type: 'bandpass' | 'highpass' | 'lowpass',
  freq: number,
  q: number,
  sampleRate: number,
): [number, number, number, number, number] {
  const clampedFreq = Math.max(20, Math.min(freq, sampleRate * 0.45));
  const w = (2 * Math.PI * clampedFreq) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * Math.max(0.1, q));
  const a0 = 1 + alpha;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = b0;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = b0;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * cos) / a0, (1 - alpha) / a0];
}

/**
 * Renders a deterministic filtered-noise foley impulse buffer in pure JS (Node-safe).
 * Peak-normalized to `<= 0.9` to avoid clipping before the master ceiling.
 */
export function renderFoleyBuffer(kind: HubFoleyKind, sampleRate = 44100, seed = 0x4f04): Float32Array {
  const spec = HUB_FOLEY_SPECS[kind];
  const len = Math.max(1, Math.floor(spec.durSec * sampleRate));
  const out = new Float32Array(len);
  const rnd = mulberry32(seed ^ (kind.length * 7919));

  // Pink-weighted deterministic noise base.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  const src = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.06;
    b1 = 0.985 * b1 + w * 0.12;
    b2 = 0.93 * b2 + w * 0.24;
    src[i] = b0 + b1 + b2 + w * 0.45;
  }

  const attackSamples = Math.max(1, Math.floor(spec.attackSec * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(spec.releaseSec * sampleRate));
  const secondAt = spec.secondImpulseAtSec ? Math.floor(spec.secondImpulseAtSec * sampleRate) : -1;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let c = biquadCoeffs(spec.filterType, spec.filterFreq, spec.q, sampleRate);

  for (let i = 0; i < len; i++) {
    if ((i & 15) === 0 && spec.sweepRatio !== 1) {
      const f = spec.filterFreq * spec.sweepRatio ** (i / len);
      c = biquadCoeffs(spec.filterType, f, spec.q, sampleRate);
    }
    const x = src[i] ?? 0;
    const y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;

    let env = i < attackSamples ? i / attackSamples : 1;
    const rem = len - i;
    if (rem < releaseSamples) env *= (rem / releaseSamples) ** 2;
    if (secondAt > 0 && i >= secondAt && i < secondAt + attackSamples * 3) {
      env = Math.max(env, 0.85 * (1 - (i - secondAt) / (attackSamples * 3)));
    }
    out[i] = y * env;
  }

  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i] ?? 0));
  if (peak > 0) {
    const norm = 0.9 / peak;
    for (let i = 0; i < len; i++) out[i] = (out[i] ?? 0) * norm;
  }
  return out;
}
