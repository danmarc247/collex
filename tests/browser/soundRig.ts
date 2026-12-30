/** The real engine on an offline context: actions at set times, then the rendered samples. */
import { ZZFX } from 'zzfx';
import type { AudioMix, ListenerState } from '../../src/engine/audio/api';
import { AudioEngineCore } from '../../src/engine/audio/engine';
import { createSampleBank } from '../../src/engine/audio/samples/bank';
import type { TierName } from '../../src/engine/quality';

export const RATE = 48000;

export const listenerAt = (tick = 0, extra: Partial<ListenerState> = {}): ListenerState => ({
  x: 0,
  z: 0,
  azimuth: 0,
  tick,
  ...extra,
});

export const mixOf = (extra: Partial<AudioMix> = {}): AudioMix => ({
  zones: { street: 1 },
  combat: 0,
  compliance: 0,
  friction: 0,
  menu: false,
  openness: 0.5,
  ...extra,
});

export interface RigOptions {
  seconds: number;
  tier: TierName;
  place?: string;
  /** Recorded sounds as in the game. Without them every sound is the generated one. */
  recorded?: boolean;
  /** 0 keeps the ambience out of the measurement. */
  ambience?: number;
}

export async function createRig(o: RigOptions) {
  const ctx = new OfflineAudioContext(2, Math.round(o.seconds * RATE), RATE);
  // The limiter is left out: without it the parts of a mix add up exactly.
  const pass = new GainNode(ctx);
  const samples = o.recorded
    ? createSampleBank({ context: ctx, read: async (path) => (await fetch(`/${path}`)).arrayBuffer() })
    : undefined;
  const engine = new AudioEngineCore({
    ctx,
    limiter: {
      connectFrom: (src) => src.connect(pass),
      connectTo: (dst) => pass.connect(dst),
      dispose: () => pass.disconnect(),
    },
    build: (...p) => ZZFX.buildSamples(...p),
    buildRate: ZZFX.sampleRate,
    ...(samples && { samples }),
  });
  await engine.unlock();
  engine.setTier(o.tier);
  engine.setScene('tenement', 1, [], o.place ?? 'corroded_noir');
  engine.setVolumes({ master: 1, effects: 1, ambience: o.ambience ?? 1 });
  await engine.ready();
  if (samples) while (samples.stats().loading > 0) await new Promise((done) => setTimeout(done, 20));
  if (samples) while (samples.warm());

  const plan = new Map<number, (() => void)[]>();
  /** Runs `action` when the rendering reaches `seconds`. */
  const at = (seconds: number, action: () => void) => {
    const quantum = Math.round((seconds * RATE) / 128);
    const list = plan.get(quantum);
    if (list) list.push(action);
    else plan.set(quantum, [action]);
  };
  const render = async (): Promise<Float32Array[]> => {
    for (const [quantum, actions] of plan) {
      const run = () => {
        for (const action of actions) action();
      };
      if (quantum === 0) run();
      else
        void ctx.suspend((quantum * 128) / RATE).then(() => {
          run();
          return ctx.resume();
        });
    }
    const out = await ctx.startRendering();
    return [out.getChannelData(0), out.getChannelData(1)];
  };
  return { ctx, engine, at, render };
}

export type Rig = Awaited<ReturnType<typeof createRig>>;

/** Power of each frequency in a stretch of a signal. */
export function spectrum(signal: Float32Array, from: number, to: number): { hz: number; power: number[] } {
  const length = Math.round((to - from) * RATE);
  let size = 1;
  while (size < length) size *= 2;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const start = Math.round(from * RATE);
  for (let i = 0; i < length; i++) re[i] = signal[start + i] ?? 0;
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j] as number, re[i] as number];
  }
  for (let span = 2; span <= size; span *= 2) {
    const angle = (-2 * Math.PI) / span;
    for (let k = 0; k < span / 2; k++) {
      const wr = Math.cos(angle * k);
      const wi = Math.sin(angle * k);
      for (let a = k; a < size; a += span) {
        const b = a + span / 2;
        const xr = (re[b] as number) * wr - (im[b] as number) * wi;
        const xi = (re[b] as number) * wi + (im[b] as number) * wr;
        re[b] = (re[a] as number) - xr;
        im[b] = (im[a] as number) - xi;
        re[a] = (re[a] as number) + xr;
        im[a] = (im[a] as number) + xi;
      }
    }
  }
  const power = Array.from({ length: size / 2 }, (_, i) => (re[i] as number) ** 2 + (im[i] as number) ** 2);
  return { hz: RATE / size, power };
}

/** Energy between two frequencies. */
export function energy(s: { hz: number; power: number[] }, low: number, high: number): number {
  let sum = 0;
  for (let i = Math.ceil(low / s.hz); i < s.power.length && i * s.hz <= high; i++) sum += s.power[i] ?? 0;
  return sum;
}

export const decibel = (ratio: number): number => 10 * Math.log10(ratio);
