/**
 * Browser-only wiring: one AudioContext shared by zzfx, Tone.js and the engine, with a Tone.js
 * compressor as the single master limiter. Loaded with dynamic import() from index.ts so neither
 * tone nor zzfx lands in the boot chunk.
 */
import { Compressor, Context, connect, getContext, setContext } from 'tone';
import { ZZFX } from 'zzfx';
import { markUsed } from '../libraryRegistry';
import { AudioEngineCore } from './engine';
import { AUDIO_TUNING } from './layers';
import { createSampleBank } from './samples/bank';
import { createSampleReader } from './samples/packs';
import { takeLoaderContext } from './startup';

export async function bootAudio(): Promise<AudioEngineCore> {
  markUsed('zzfx');
  markUsed('tone');
  const loader = takeLoaderContext();
  const ctx = loader ?? new AudioContext({ latencyHint: 'interactive' });
  // Stay silent until unlock(): some browsers start a context running when the page has focus.
  if (!loader && ctx.state === 'running') await ctx.suspend().catch(() => undefined);

  const old = ZZFX.audioContext;
  ZZFX.audioContext = ctx;
  if (old && old !== ctx) old.close().catch(() => undefined);

  const toneCtx = new Context(ctx);
  // Tone opens a context of its own while it loads. The second argument closes it.
  setContext(toneCtx, true);
  const limiter = new Compressor({
    context: getContext(),
    threshold: AUDIO_TUNING.limiterDb,
    ratio: 20,
    attack: 0.002,
    release: 0.15,
    knee: 0,
  });

  return new AudioEngineCore({
    ctx,
    limiter: {
      connectFrom: (src) => connect(src, limiter),
      connectTo: (dst) => limiter.connect(dst),
      dispose: () => limiter.dispose(),
    },
    build: (...p) => ZZFX.buildSamples(...p),
    buildRate: ZZFX.sampleRate,
    samples: createSampleBank({
      context: ctx,
      read: createSampleReader(async (path) => {
        const response = await fetch(`${import.meta.env.BASE_URL}${path}`, {
          priority: 'low',
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok) throw new Error(`${path}: ${response.status}`);
        return response.arrayBuffer();
      }),
    }),
    onDispose: () => {
      toneCtx.dispose();
    },
  });
}

/** Read-only sample synthesis helper for the debug library lab (never plays audio). */
export function buildDebugZzfxSamples(...params: Parameters<typeof ZZFX.buildSamples>): {
  samples: Float32Array | number[];
  sampleRate: number;
} {
  return {
    samples: ZZFX.buildSamples(...params),
    sampleRate: ZZFX.sampleRate,
  };
}

/** Read-only Tone.js context probe for the debug library lab. */
export function probeToneContext(): { state: string; sampleRate: number; lookAhead: number } {
  const ctx = getContext();
  return {
    state: ctx.state,
    sampleRate: ctx.sampleRate,
    lookAhead: ctx.lookAhead,
  };
}
