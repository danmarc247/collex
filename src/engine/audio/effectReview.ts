/** Review only. Render the same two dry sources through the actual game graph. */

import type { AudioMix } from './api';
import { AudioEngineCore } from './engine';

interface Scene {
  name: string;
  place?: string;
  mix?: Partial<AudioMix>;
  far?: boolean;
  wall?: boolean;
  fall?: boolean;
  calm?: boolean;
  cue?: string;
}

export const SEGMENT_SECONDS = 3;
export const EFFECT_SCENES: readonly Scene[] = [
  { name: 'Passage', mix: { openness: 0 } },
  { name: 'Hall', mix: { openness: 1 } },
  { name: 'White Void', place: 'white_void' },
  { name: 'Final arena', place: 'wet_room_finale' },
  { name: 'Near' },
  { name: 'Far', far: true },
  { name: 'Behind a wall', wall: true },
  { name: 'Low health', mix: { health: 0.05 } },
  { name: 'Menu', mix: { menu: true } },
  { name: 'Halt', mix: { entrance: true } },
  { name: 'Full Friction', mix: { friction: 1 } },
  { name: 'Broken signal', place: 'synaptic_cortex' },
  { name: 'Boss arrival', mix: { bossDistance: 4 } },
  { name: 'Boss falls at low health', mix: { health: 0.05 }, fall: true },
  { name: 'Calm signal', place: 'synaptic_cortex', mix: { friction: 1 }, calm: true },
  { name: 'Steam', cue: 'fault_steam' },
  { name: 'Sparks', cue: 'fault_sparks' },
  { name: 'Short circuit', cue: 'fault_arc' },
  { name: 'Warning under menu', mix: { menu: true, health: 0.05 }, cue: 'telegraph' },
];

export async function renderEffectReview() {
  const { buildDebugZzfxSamples } = await import('./boot');
  const rate = 48000;
  const ctx = new OfflineAudioContext(2, rate * SEGMENT_SECONDS * EFFECT_SCENES.length, rate);
  const limiter = ctx.createDynamicsCompressor();
  const engine = new AudioEngineCore({
    ctx,
    limiter: {
      connectFrom: (src) => src.connect(limiter),
      connectTo: (dst) => limiter.connect(dst),
      dispose: () => limiter.disconnect(),
    },
    build: (...p) => buildDebugZzfxSamples(...p).samples,
    buildRate: buildDebugZzfxSamples().sampleRate,
  });
  try {
    await engine.unlock();
    engine.setTier('high');
    engine.setVolumes({ master: 1, ambience: 0, effects: 1 });
    let failed = '';
    for (const [index, s] of EFFECT_SCENES.entries()) {
      const start = index * SEGMENT_SECONDS;
      const mix: AudioMix = {
        zones: { street: 1 },
        combat: 0,
        compliance: 0,
        friction: 0,
        menu: false,
        health: 1,
        openness: 0.5,
        ...s.mix,
      };
      const listener = {
        tick: index * 180,
        x: 0,
        z: 0,
        azimuth: 0,
        blocked: () => !!s.wall,
        reducedMotion: s.calm ?? false,
      };
      const change = () => {
        engine.setScene('tenement', 1, [], s.place ?? 'corroded_noir');
        engine.settle(listener, s.fall ? { ...mix, bossDistance: 4 } : mix);
      };
      if (start === 0) change();
      else
        void ctx.suspend(start).then(() => {
          change();
          return ctx.resume();
        });
      for (let n = 1; n <= 24; n++) {
        void ctx.suspend(start + n / 10).then(() => {
          listener.tick = index * 180 + n * 6;
          if (s.fall && n === 2)
            engine.handle(
              [{ type: 'death', entity: 1, kind: 'enforcer', elite: true, x: 0, z: 1 }],
              listener,
            );
          engine.update(listener, s.fall && n === 1 ? { ...mix, bossDistance: 4 } : mix, 0.1);
          if (n === 4 || n === 12) {
            const cue = s.cue ?? (n === 4 ? 'shot' : 'explosion');
            if (!engine.play(cue, listener, 0, s.far ? 12 : 2)) failed = cue;
          }
          return ctx.resume();
        });
      }
    }
    const buffer = await ctx.startRendering();
    if (failed) throw Error(`Missing review cue ${failed}`);
    return buffer;
  } finally {
    engine.dispose();
  }
}
