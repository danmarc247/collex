/** Low-frequency modulators of ambience layers. */
import type { Lfo } from './layerTypes';

export interface LfoNodes {
  readonly osc: OscillatorNode;
  /** The modulator, -1..1. */
  readonly out: AudioNode;
  readonly nodes: readonly AudioNode[];
}

/**
 * A rounded gate is a sine pressed flat by tanh. A low-pass on a square wave would say the same, but
 * below a few hertz the filter of the browser loses its precision and its output climbs without end.
 */
export function createLfo(ctx: BaseAudioContext, l: Lfo): LfoNodes {
  if (!l.smooth) {
    const osc = new OscillatorNode(ctx, { type: l.shape ?? 'sine', frequency: l.rate });
    return { osc, out: osc, nodes: [osc] };
  }
  const osc = new OscillatorNode(ctx, { type: 'sine', frequency: l.rate });
  // As steep as the edge a low-pass at `smooth` hertz would leave.
  const steep = l.smooth / l.rate;
  const curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(steep * (i / 1024 - 1)));
  const shaper = new WaveShaperNode(ctx, { curve });
  osc.connect(shaper);
  return { osc, out: shaper, nodes: [osc, shaper] };
}
