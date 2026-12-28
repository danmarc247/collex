/**
 * Auditions a local music file from the debug view (Tab, LIVE STATE) as a seamless loop.
 * The game's own soundtrack is `ownerLoop.ts`, one file per slot from `public/music/`.
 */
export interface MusicPlayer {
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
  let localRequest = 0;
  let disposed = false;
  let trackLabel = 'none (drop .mp3 into public/music/)';
  const pendingStops = new Set<{ timer: ReturnType<typeof setTimeout>; stopNow: () => void }>();

  function stopNodesNow(src: AudioBufferSourceNode, gain: GainNode): void {
    try {
      src.stop();
      src.disconnect();
      gain.disconnect();
    } catch {
      // already stopped
    }
  }

  function scheduleStop(src: AudioBufferSourceNode, gain: GainNode, delayMs: number): void {
    const entry = {
      timer: 0 as unknown as ReturnType<typeof setTimeout>,
      stopNow: () => stopNodesNow(src, gain),
    };
    entry.timer = setTimeout(() => {
      pendingStops.delete(entry);
      entry.stopNow();
    }, delayMs);
    pendingStops.add(entry);
  }

  function ensureContext(): AudioContext | null {
    if (disposed || typeof window === 'undefined') return null;
    if (!ctx) {
      if (!window.AudioContext) return null;
      ctx = new window.AudioContext();
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (!masterGain) {
      masterGain = ctx.createGain();
      masterGain.gain.value = volume;
      masterGain.connect(ctx.destination);
    }
    return ctx;
  }

  function crossfadeTo(buf: AudioBuffer, label: string): void {
    const c = ensureContext();
    if (disposed || !c || !masterGain) return;
    const now = c.currentTime;

    if (activeSource && activeGain) {
      const oldSrc = activeSource;
      const oldGain = activeGain;
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(oldGain.gain.value, now);
      oldGain.gain.linearRampToValueAtTime(0.0001, now + FADE_SEC);
      scheduleStop(oldSrc, oldGain, (FADE_SEC + 0.1) * 1000);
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

  return {
    async loadLocalFile(file) {
      const request = ++localRequest;
      const c = ensureContext();
      if (!c) throw new Error('Web Audio unavailable');
      const arr = await file.arrayBuffer();
      if (disposed || request !== localRequest) return trackLabel;
      const buf = await c.decodeAudioData(arr);
      if (disposed || request !== localRequest) return trackLabel;
      crossfadeTo(buf, `${file.name} (local loop)`);
      return trackLabel;
    },
    setVolume(vol) {
      if (disposed || !Number.isFinite(vol)) return;
      volume = Math.max(0, Math.min(1, vol));
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.08);
      }
    },
    stop() {
      localRequest++;
      if (!activeSource || !activeGain || !ctx) return;
      const now = ctx.currentTime;
      const s = activeSource;
      const g = activeGain;
      activeSource = null;
      activeGain = null;
      trackLabel = 'stopped';
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.35);
      scheduleStop(s, g, 420);
    },
    currentTrack: () => trackLabel,
    dispose() {
      if (disposed) return;
      disposed = true;
      localRequest++;
      for (const entry of pendingStops) {
        clearTimeout(entry.timer);
        entry.stopNow();
      }
      pendingStops.clear();
      if (activeSource && activeGain) {
        const s = activeSource;
        const g = activeGain;
        activeSource = null;
        activeGain = null;
        stopNodesNow(s, g);
      }
      trackLabel = 'stopped';
      masterGain?.disconnect();
      if (!existingCtx && ctx) void ctx.close().catch(() => {});
      ctx = null;
      masterGain = null;
    },
  };
}
