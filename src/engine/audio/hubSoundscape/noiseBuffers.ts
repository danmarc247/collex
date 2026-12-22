/** Seeded noise loop and hall impulse. */

import { mulberry32 } from '../spatial';

export function createLoopNoiseBuffer(ctx: BaseAudioContext, seed: number): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const len = Math.floor(sr * 2);
  const data = new Float32Array(len);
  const rnd = mulberry32(seed ^ 0x9e37);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = rnd() * 2 - 1;
    last = (last + 0.04 * w) / 1.04;
    data[i] = last * 2.2;
  }
  const fade = Math.min(256, len >> 2);
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    const head = data[i] ?? 0;
    const tail = data[len - fade + i] ?? 0;
    data[len - fade + i] = tail * (1 - t) + head * t;
  }
  const buf = ctx.createBuffer(1, len, sr);
  buf.getChannelData(0).set(data);
  return buf;
}

export function createHallImpulseBuffer(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const len = Math.max(1, Math.floor(sr * seconds));
  const buf = ctx.createBuffer(2, len, sr);
  const rnd = mulberry32(seed ^ 0x517cc);
  const decay = 6.9 / seconds;
  for (let ch = 0; ch < 2; ch++) {
    const arr = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      lp += 0.25 * (rnd() * 2 - 1 - lp);
      arr[i] = lp * Math.exp(-decay * t) * 0.25;
    }
  }
  return buf;
}
