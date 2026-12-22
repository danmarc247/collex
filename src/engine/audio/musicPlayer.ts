/**
 * Owner MP3 Loop Player (zero music generated or bundled — strictly plays owner-supplied MP3s).
 *
 * Drop seamless `.mp3` loops into `public/music/` named by tileset (`white_void.mp3`),
 * scene (`hub.mp3`, `tenement.mp3`, `foundry.mp3`, `stacks.mp3`), or `default.mp3`.
 * Also supports auditioning local `.mp3` files directly from the Debug Atlas (`loadLocalFile`).
 *
 * Uses Web Audio API `AudioBufferSourceNode` with `loop = true` and smooth GainNode crossfades.
 */
export interface MusicPlayer {
  /** Try to load and seamlessly crossfade to the best matching MP3 loop for (scene, tilesetId). */
  playFor(scene: string, tilesetId?: string): Promise<boolean>;
  /** Audition a local File object (e.g. from an `<input type="file" accept="audio/mpeg">`). */
  loadLocalFile(file: File): Promise<string>;
  /** Set music gain 0..1. */
  setVolume(vol: number): void;
  /** Stop current track with a short fade. */
  stop(): void;
  /** Currently playing track label, or 'none (drop .mp3 into public/music/)'. */
  currentTrack(): string;
  dispose(): void;
}

const FADE_SEC = 1.1;

export function createMusicPlayer(existingCtx?: AudioContext): MusicPlayer {
  let ctx: AudioContext | null = existingCtx ?? null;
  let masterGain: GainNode | null = null;
  let activeSource: AudioBufferSourceNode | null = null;
  let activeGain: GainNode | null = null;
  let volume = 0.7;
  let trackLabel = 'none (drop .mp3 into public/music/)';
  let currentUrl = '';
  const bufferCache = new Map<string, AudioBuffer | null>();

  function ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    if (!masterGain) {
      masterGain = ctx.createGain();
      masterGain.gain.value = volume;
      masterGain.connect(ctx.destination);
    }
    return ctx;
  }

  function crossfadeTo(buf: AudioBuffer, label: string): void {
    const c = ensureContext();
    if (!c || !masterGain) return;
    const now = c.currentTime;

    if (activeSource && activeGain) {
      const oldSrc = activeSource;
      const oldGain = activeGain;
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(oldGain.gain.value, now);
      oldGain.gain.linearRampToValueAtTime(0.0001, now + FADE_SEC);
      setTimeout(
        () => {
          try {
            oldSrc.stop();
            oldSrc.disconnect();
            oldGain.disconnect();
          } catch {
            // already stopped
          }
        },
        (FADE_SEC + 0.1) * 1000,
      );
    }

    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1, now + FADE_SEC);
    src.connect(g);
    g.connect(masterGain);
    src.start(now);

    activeSource = src;
    activeGain = g;
    trackLabel = label;
  }

  async function fetchDecoded(url: string): Promise<AudioBuffer | null> {
    if (bufferCache.has(url)) return bufferCache.get(url) ?? null;
    const c = ensureContext();
    if (!c) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        bufferCache.set(url, null);
        return null;
      }
      const ct = res.headers.get('content-type') ?? '';
      if (ct.includes('text/html')) {
        bufferCache.set(url, null);
        return null;
      }
      const arr = await res.arrayBuffer();
      const decoded = await c.decodeAudioData(arr);
      bufferCache.set(url, decoded);
      return decoded;
    } catch {
      bufferCache.set(url, null);
      return null;
    }
  }

  return {
    async playFor(scene, tilesetId) {
      const candidates = [
        tilesetId ? `./music/${tilesetId}.mp3` : null,
        `./music/${scene}.mp3`,
        './music/default.mp3',
      ].filter((u): u is string => Boolean(u));

      for (const url of candidates) {
        if (url === currentUrl && activeSource) return true;
        const buf = await fetchDecoded(url);
        if (buf) {
          currentUrl = url;
          crossfadeTo(buf, url.replace('./music/', ''));
          return true;
        }
      }
      return false;
    },
    async loadLocalFile(file) {
      const c = ensureContext();
      if (!c) throw new Error('Web Audio unavailable');
      const arr = await file.arrayBuffer();
      const buf = await c.decodeAudioData(arr);
      currentUrl = `local:${file.name}`;
      crossfadeTo(buf, `${file.name} (local loop)`);
      return trackLabel;
    },
    setVolume(vol) {
      volume = Math.max(0, Math.min(1, vol));
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.08);
      }
    },
    stop() {
      if (!activeSource || !activeGain || !ctx) return;
      const now = ctx.currentTime;
      const s = activeSource;
      const g = activeGain;
      activeSource = null;
      activeGain = null;
      currentUrl = '';
      trackLabel = 'stopped';
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.35);
      setTimeout(() => {
        try {
          s.stop();
          s.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      }, 420);
    },
    currentTrack: () => trackLabel,
    dispose() {
      this.stop();
      bufferCache.clear();
      if (!existingCtx && ctx) void ctx.close();
      ctx = null;
      masterGain = null;
    },
  };
}
export { createStemPlayer } from './stemPlayer';
