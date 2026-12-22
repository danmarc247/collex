---
name: game-audio
description: Use when adding sound effects, ambience, the owner's music loops or spatial 3D audio to the game, or when touching the audio context.
---

# Audio

Four layers share exactly one `AudioContext`:

| Layer | Use for | Package |
|---|---|---|
| Generated one-shots | UI blips, hits, pickups, explosions | `zzfx@1.4.0` |
| Decoded samples, spatial sound | footsteps, voices, ambience in the world | `THREE.Audio`, `THREE.PositionalAudio` on one `AudioListener` |
| Synthesised ambience | blended layers, reverb, delay | `tone@15.1.22` |
| Music | the owner's loops, one per slot | Web Audio, `src/engine/audio/ownerLoop.ts` |

## Shared context

```ts
import * as THREE from 'three/webgpu';
import * as Tone from 'tone';
const { ZZFX, zzfx } = await import('zzfx');          // browser only, see below

const ctx = new AudioContext();
const old = ZZFX.audioContext; ZZFX.audioContext = ctx; await old.close();
THREE.AudioContext.setContext(ctx);
Tone.setContext(new Tone.Context(ctx));

const listener = new THREE.AudioListener(); camera.add(listener);
// listener.context === ctx, Tone.getContext().rawContext === ctx, ZZFX.audioContext === ctx
```

Tested: all three end up on the same context.

## Gotchas

- `zzfx` creates its own `AudioContext` when the module loads and throws in Node. Import it dynamically, in browser code only; never from `src/sim` or from unit tests.
- `zzfx` ships no types. Add `src/types/zzfx.d.ts`:

```ts
declare module 'zzfx' {
  export const ZZFX: {
    audioContext: AudioContext; volume: number; sampleRate: number;
    play(...p: (number | undefined)[]): AudioBufferSourceNode;
    buildSamples(...p: (number | undefined)[]): number[];
    playSamples(samples: number[][], volumeScale?: number, rate?: number, pan?: number, loop?: boolean): AudioBufferSourceNode;
  };
  export function zzfx(...p: (number | undefined)[]): AudioBufferSourceNode;
}
```

- Browsers start the context suspended. On the first click or key press: `await ctx.resume()`.
- Create the context once in the root module. Never recreate it on hot reload or scene change.

## Patterns

- Systems do not play sounds directly. They emit an event on the bus (`bus.emit('sfx', 'pickup')`); one audio system maps events to sounds. That keeps `src/sim` free of audio and makes tests silent.
- Keep zzfx parameter arrays in one `sounds.ts` table keyed by name.
- Samples: load OGG through `THREE.AudioLoader`, play through `THREE.Audio` (non-spatial) or `THREE.PositionalAudio` attached to the emitting object. Mono files for positional sounds.
- Music: never generate, synthesise or source it. The owner supplies one loop per slot (41 slots, `public/music/README.md`); `src/game/musicSlots.ts` picks the slot, a missing file is silent. No stems, layers or fallback files. A new zone or hub gets its slots from `SECTORS`; add its rows to the README and `manifest.json`.
- Settings: separate volumes for master, music and effects, saved with the other settings; a mute toggle; pause audio when the tab is hidden.
- Sample packs come from the sources in `assets-sourcing`.

## Loudness

Target from `GAME.md`: samples at -18 LUFS integrated, true peak at most -1.5 dB. Tool: `ffmpeg` (tested: measured a file at -22.6 LUFS, normalized it to -17.9).

```bash
# measure
ffmpeg -hide_banner -nostats -i in.ogg -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:"
# normalize while converting
ffmpeg -i in.wav -af "loudnorm=I=-18:TP=-1.5:LRA=11" -ar 48000 -c:a libvorbis -q:a 5 out.ogg
```

- Normalize every sample in the asset pipeline, then balance categories with the volume settings, not by editing files.
- Very short one-shots measure unreliably; check them by peak and by ear against a reference sound.
- One limiter on the master output (`DynamicsCompressorNode` or `Tone.Limiter`) so stacked effects cannot clip.
- `zzfx` sounds are generated at runtime: set their volume parameter against the same reference sound.
