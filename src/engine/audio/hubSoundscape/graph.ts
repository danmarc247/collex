/** Audio graph of the soundscape: buses, echo, hall and the emitter of every zone. */

import { STEREO_BUS } from '../audioGraph';
import { panFor } from '../spatial';
import { disconnectSafely, stopAudioSource } from './audioContext';
import { buildEmitter, type EmitterGraph } from './emitter';
import { HUB_TRUE_PEAK_DB } from './loudness.data';
import { createHallImpulseBuffer, createLoopNoiseBuffer } from './noiseBuffers';
import { HUB_ACOUSTIC_ZONES, HUB_ZONE_IDS, type HubZoneId, type HubZoneWeights } from './zones.data';

export interface SoundscapeGraph {
  readonly ctx: BaseAudioContext;
  readonly master: GainNode;
  readonly duck: GainNode;
  readonly foleyBus: GainNode;
  readonly reverbIn: GainNode;
  readonly delayIn: GainNode;
  readonly emitters: Map<HubZoneId, EmitterGraph>;
  /** Buses and effects, to be disconnected on dispose. */
  readonly nodes: AudioNode[];
}

const hallImpulseCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
const loopNoiseCache = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();

function getCachedHallImpulse(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  let byKey = hallImpulseCache.get(ctx);
  if (!byKey) {
    byKey = new Map();
    hallImpulseCache.set(ctx, byKey);
  }
  const key = `${seconds}:${seed}`;
  let buf = byKey.get(key);
  if (!buf) {
    buf = createHallImpulseBuffer(ctx, seconds, seed);
    byKey.set(key, buf);
  }
  return buf;
}

function getCachedLoopNoise(ctx: BaseAudioContext, seed: number): AudioBuffer {
  let bySeed = loopNoiseCache.get(ctx);
  if (!bySeed) {
    bySeed = new Map();
    loopNoiseCache.set(ctx, bySeed);
  }
  let buf = bySeed.get(seed);
  if (!buf) {
    buf = createLoopNoiseBuffer(ctx, seed);
    bySeed.set(seed, buf);
  }
  return buf;
}

/** Builds and connects everything; the zone emitters start at once, with gain 0. */
export function buildSoundscapeGraph(
  ctx: BaseAudioContext,
  seed: number,
  masterGain: number,
  duckGain: number,
): SoundscapeGraph {
  const nodes: AudioNode[] = [];
  const keep = <T extends AudioNode>(node: T): T => {
    nodes.push(node);
    return node;
  };

  // Master bus: ducking -> master ceiling (-18 LUFS) -> peak limiter (-1.5 dBTP) -> destination.
  const limiter = keep(
    new DynamicsCompressorNode(ctx, {
      threshold: HUB_TRUE_PEAK_DB,
      ratio: 20,
      attack: 0.002,
      release: 0.15,
      knee: 0,
    }),
  );
  const master = keep(new GainNode(ctx, { gain: masterGain }));
  const duck = keep(new GainNode(ctx, { gain: duckGain }));
  const foleyBus = keep(new GainNode(ctx, { gain: 1 }));

  duck.connect(master);
  foleyBus.connect(master);
  master.connect(limiter);
  limiter.connect(ctx.destination);

  // Shared delay & feedback echo for hub concrete acoustics.
  const delay = keep(new DelayNode(ctx, { delayTime: 0.37, maxDelayTime: 1.0 }));
  const delayLp = keep(
    new BiquadFilterNode(ctx, { ...STEREO_BUS, type: 'lowpass', frequency: 2200, Q: 0.7 }),
  );
  const delayFb = keep(new GainNode(ctx, { gain: 0.32 }));
  const delayWet = keep(new GainNode(ctx, { gain: 0.28 }));
  const delayIn = keep(new GainNode(ctx, { gain: 1 }));
  delayIn.connect(delay).connect(delayLp).connect(delayWet).connect(duck);
  delayLp.connect(delayFb).connect(delay);

  // Shared reverb bus (synthetic damped noise tail via ConvolverNode when supported).
  const reverbIn = keep(new GainNode(ctx, { gain: 1 }));
  const reverbWet = keep(new GainNode(ctx, { gain: 0.3 }));
  if (typeof ConvolverNode === 'function') {
    const ir = getCachedHallImpulse(ctx, 2.6, seed);
    const convolver = keep(new ConvolverNode(ctx, { buffer: ir }));
    reverbIn.connect(convolver).connect(reverbWet).connect(duck);
  } else {
    reverbIn.connect(reverbWet).connect(duck);
  }

  const noiseBuf = getCachedLoopNoise(ctx, seed);
  const emitters = new Map<HubZoneId, EmitterGraph>();
  for (const id of HUB_ZONE_IDS) {
    const zone = HUB_ACOUSTIC_ZONES[id];
    const em = buildEmitter(ctx, zone, noiseBuf, duck, reverbIn, delayIn);
    emitters.set(id, em);
  }

  return { ctx, master, duck, foleyBus, reverbIn, delayIn, emitters, nodes };
}

/** Moves the duck bus: at once in test mode or without elapsed time, else smoothly. */
export function applyDuckGain({ ctx, duck }: SoundscapeGraph, duckGain: number, atOnce: boolean): void {
  const now = ctx.currentTime;
  if (atOnce) {
    duck.gain.setValueAtTime(duckGain, now);
  } else {
    duck.gain.setTargetAtTime(duckGain, now, 0.04);
  }
}

/** Fades and pans the zones for a listener. */
export function applyEmitterStates(
  { ctx, emitters }: SoundscapeGraph,
  weights: HubZoneWeights,
  muted: boolean,
  x: number,
  z: number,
  azimuth: number,
): void {
  const now = ctx.currentTime;
  for (const id of HUB_ZONE_IDS) {
    const em = emitters.get(id);
    if (!em) continue;
    const zone = HUB_ACOUSTIC_ZONES[id];
    const w = muted ? 0 : weights[id];
    const pan = panFor(zone.x - x, zone.z - z, azimuth);
    em.gain.gain.setTargetAtTime(w, now, 0.08);
    em.panner.pan.setTargetAtTime(pan, now, 0.06);
  }
}

/** Stops every source and disconnects every node. */
export function disposeGraph({ emitters, nodes }: SoundscapeGraph): void {
  for (const em of emitters.values()) {
    for (const s of em.sources) stopAudioSource(s);
    for (const n of em.nodes) disconnectSafely(n);
  }
  emitters.clear();
  for (const n of nodes) disconnectSafely(n);
  nodes.length = 0;
}
