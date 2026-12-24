import { expect, test, vi } from 'vitest';

/** Every filter behind `starts`, following the connections made while `build` ran. */
function filtersBehind<T>(build: () => T, starts: (built: T) => AudioNode[]): BiquadFilterNode[] {
  const wires = new Map<AudioNode, AudioNode[]>();
  const connect = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
  const watch = vi.spyOn(AudioNode.prototype, 'connect').mockImplementation(function (
    this: AudioNode,
    ...a: unknown[]
  ) {
    if (a[0] instanceof AudioNode) wires.set(this, [...(wires.get(this) ?? []), a[0]]);
    return connect.apply(this, a) as AudioNode;
  } as typeof AudioNode.prototype.connect);
  const seen = new Set<AudioNode>(starts(build()));
  watch.mockRestore();
  for (const node of seen) for (const next of wires.get(node) ?? []) seen.add(next);
  return [...seen].filter((n) => n instanceof BiquadFilterNode);
}

// Firefox: "BiquadFilterNode channel count changes may produce audio glitches", 197 times in two minutes.
test('shared echo and reverb filters keep two channels when mono and stereo sounds take turns', async () => {
  const { AudioGraph } = await import('../../src/engine/audio/audioGraph');
  const { buildSoundscapeGraph } = await import('../../src/engine/audio/hubSoundscape/graph');
  const { blendCharacter, zoneWeights } = await import('../../src/engine/audio/layers');
  const ctx = new OfflineAudioContext(2, 4800, 48000);
  const port = {
    connectFrom: (src: AudioNode) => void src.connect(ctx.destination),
    connectTo: () => {},
    dispose: () => {},
  };
  const mix = { zones: {}, combat: 0, compliance: 0, friction: 0, menu: false };
  const engine = filtersBehind(
    () => new AudioGraph(ctx, port, blendCharacter(zoneWeights(mix))),
    (g) => [g.ambRevIn, g.fxRevIn, g.ambDelIn, g.fxDelIn],
  );
  const hub = filtersBehind(
    () => buildSoundscapeGraph(ctx, 7, 1, 1),
    (g) => [g.delayIn, g.reverbIn],
  );
  expect(engine).toHaveLength(7);
  expect(hub).toHaveLength(1);
  for (const f of [...engine, ...hub])
    expect([f.type, f.channelCount, f.channelCountMode]).toEqual([f.type, 2, 'explicit']);
});

test('the engine leaves one audio context open, not the spare ones of its libraries', async () => {
  const made: AudioContext[] = [];
  const Native = window.AudioContext;
  window.AudioContext = class extends Native {
    constructor(options?: AudioContextOptions) {
      super(options);
      made.push(this);
    }
  };
  try {
    const { createAudioEngine } = await import('../../src/engine/audio/index');
    const engine = await createAudioEngine();
    await vi.waitFor(() => expect(made.filter((c) => c.state !== 'closed')).toEqual([engine.context]));
    engine.dispose();
  } finally {
    window.AudioContext = Native;
  }
});
