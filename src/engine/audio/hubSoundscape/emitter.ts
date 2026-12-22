/** Sound source of one zone: noise bed, oscillators, filter, panner and sends. */

import type { HubAcousticZoneSpec } from './zones.data';

export interface EmitterGraph {
  readonly gain: GainNode;
  readonly panner: StereoPannerNode;
  readonly sources: AudioScheduledSourceNode[];
  readonly nodes: AudioNode[];
}

export function buildEmitter(
  ctx: BaseAudioContext,
  zone: HubAcousticZoneSpec,
  noiseBuf: AudioBuffer,
  duckOut: AudioNode,
  reverbIn: AudioNode,
  delayIn: AudioNode,
): EmitterGraph {
  const nodes: AudioNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];

  const out = new GainNode(ctx, { gain: 0 });
  const panner = new StereoPannerNode(ctx, { pan: 0 });
  const filter = new BiquadFilterNode(ctx, {
    type: zone.kind === 'rain' ? 'bandpass' : 'lowpass',
    frequency: zone.filterFreq,
    Q: zone.filterQ,
  });
  const revSend = new GainNode(ctx, { gain: zone.reverbSend });
  const delSend = new GainNode(ctx, { gain: zone.delaySend });
  nodes.push(out, panner, filter, revSend, delSend);

  filter.connect(out).connect(panner);
  panner.connect(duckOut);
  panner.connect(revSend).connect(reverbIn);
  panner.connect(delSend).connect(delayIn);

  const noiseSrc = new AudioBufferSourceNode(ctx, { buffer: noiseBuf, loop: true });
  const noiseGain = new GainNode(ctx, { gain: zone.freqs.length > 0 ? 0.35 : 0.85 });
  noiseSrc.connect(noiseGain).connect(filter);
  noiseSrc.start(0);
  nodes.push(noiseSrc, noiseGain);
  sources.push(noiseSrc);

  for (let i = 0; i < zone.freqs.length; i++) {
    const freq = zone.freqs[i] ?? 60;
    const osc = new OscillatorNode(ctx, {
      type: zone.kind === 'buzz' ? 'sawtooth' : 'sine',
      frequency: freq,
    });
    const oscGain = new GainNode(ctx, { gain: 0.4 / (1 + i) });
    osc.connect(oscGain).connect(filter);
    osc.start(0);
    nodes.push(osc, oscGain);
    sources.push(osc);
  }

  return { gain: out, panner, sources, nodes };
}
