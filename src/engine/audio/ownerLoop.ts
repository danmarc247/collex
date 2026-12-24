/** Largest file that is played: about five minutes at 320 kbps. */
const MAX_BYTES = 12_000_000;
const FADE_S = 1.1;

/** Plays one owner file per slot as a loop. At most two decoded loops exist: the current and the fading one. */
export function createOwnerLoop(
  output: AudioNode,
  files: ReadonlySet<string>,
  load = (file: string, signal: AbortSignal) => fetch(`./music/${file}`, { signal }),
) {
  const ctx = output.context;
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(output);
  let volume = -1;
  let slot: string | null | undefined;
  let request: AbortController | undefined;
  const rejected = new Set<string>();
  type Voice = { file: string; source: AudioBufferSourceNode; gain: GainNode; startedAt: number };
  let current: Voice | undefined;
  let outgoing: Voice | undefined;
  let disposed = false;

  function disconnect(voice: Voice) {
    voice.source.disconnect();
    voice.gain.disconnect();
    if (outgoing === voice) outgoing = undefined;
  }
  function stopOutgoing() {
    if (!outgoing) return;
    outgoing.source.stop();
    disconnect(outgoing);
  }
  function retire(seconds: number) {
    stopOutgoing();
    if (!current) return;
    const voice = current;
    current = undefined;
    outgoing = voice;
    const now = ctx.currentTime;
    // Firefox has no cancelAndHoldAtTime, so the level of an unfinished fade-in is worked out here.
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(Math.min(1, (now - voice.startedAt) / FADE_S), now);
    voice.gain.gain.linearRampToValueAtTime(0, now + seconds);
    voice.source.stop(now + seconds);
    voice.source.onended = () => disconnect(voice);
  }

  return {
    async select(next: string | null, level: number) {
      if (disposed) return;
      if (volume !== level) {
        volume = level;
        bus.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
      }
      // Muted, the loop that plays goes on unheard and keeps its place; no other one is loaded.
      const wanted = level || current?.file === `${next}.mp3` ? next : null;
      if (wanted === slot) return;
      slot = wanted;
      request?.abort();
      const file = wanted && `${wanted}.mp3`;
      if (!file || !files.has(file) || rejected.has(file)) {
        retire(next === null ? 0.35 : FADE_S);
        return;
      }
      // Back to the loop that never stopped, while another one was still loading.
      if (current?.file === file) return;
      stopOutgoing();
      const controller = new AbortController();
      request = controller;
      try {
        const response = await load(file, controller.signal);
        if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
          throw new Error('Missing audio');
        const size = Number(response.headers.get('content-length'));
        const bytes = size > MAX_BYTES ? null : await response.arrayBuffer();
        if (controller.signal.aborted) return;
        if (!bytes || bytes.byteLength > MAX_BYTES) {
          console.warn(`Music file over 12 MB skipped: ${file}`);
          throw new Error('Oversized audio');
        }
        const buffer = await ctx.decodeAudioData(bytes);
        if (controller.signal.aborted) return;
        retire(FADE_S);
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain);
        gain.connect(bus);
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_S);
        source.start();
        current = { file, source, gain, startedAt: ctx.currentTime };
      } catch {
        if (controller.signal.aborted) return;
        rejected.add(file);
        retire(FADE_S);
      }
    },
    status(next: string | null) {
      const file = next && `${next}.mp3`;
      if (!file) return 'silent';
      if (rejected.has(file)) return `${file} · unavailable`;
      return files.has(file) ? file : `${file} · missing`;
    },
    dispose() {
      disposed = true;
      request?.abort();
      retire(0);
      stopOutgoing();
      bus.disconnect();
    },
  };
}
