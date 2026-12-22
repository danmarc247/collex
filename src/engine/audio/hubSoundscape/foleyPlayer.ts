/** Plays foley buffers through the graph; every buffer is rendered once. */

import { disconnectSafely } from './audioContext';
import type { HubFoleyKind, HubFoleySpec } from './foley.data';
import { renderFoleyBuffer } from './foleyBuffer';
import type { SoundscapeGraph } from './graph';

export class FoleyPlayer {
  private readonly buffers = new Map<HubFoleyKind, AudioBuffer>();
  private readonly seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  play(graph: SoundscapeGraph, kind: HubFoleyKind, gain: number, pan: number, spec: HubFoleySpec): void {
    const { ctx, foleyBus, reverbIn, delayIn } = graph;
    try {
      let buffer = this.buffers.get(kind);
      if (!buffer) {
        const samples = renderFoleyBuffer(kind, ctx.sampleRate, this.seed);
        buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        buffer.getChannelData(0).set(samples);
        this.buffers.set(kind, buffer);
      }

      const now = ctx.currentTime;
      const tempNodes: AudioNode[] = [];
      const src = new AudioBufferSourceNode(ctx, { buffer });
      const g = new GainNode(ctx, { gain });
      const p = new StereoPannerNode(ctx, { pan });
      tempNodes.push(src, g, p);
      src.connect(g).connect(p);
      p.connect(foleyBus);
      if (spec.reverbSend > 0) {
        const r = new GainNode(ctx, { gain: spec.reverbSend });
        p.connect(r).connect(reverbIn);
        tempNodes.push(r);
      }
      if (spec.delaySend > 0) {
        const d = new GainNode(ctx, { gain: spec.delaySend });
        p.connect(d).connect(delayIn);
        tempNodes.push(d);
      }
      src.onended = () => {
        for (const node of tempNodes) disconnectSafely(node);
      };
      src.start(now);
    } catch {
      // Headless or mock contexts without full WebAudio node constructors remain safe.
    }
  }

  clear(): void {
    this.buffers.clear();
  }
}
