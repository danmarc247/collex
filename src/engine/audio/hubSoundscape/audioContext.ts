/** Finds an audio context and lets go of nodes without throwing. */

/** Detects `?test=1` safely across browser and headless Node environments. */
export function detectTestMode(explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  const search = (globalThis as { location?: { search?: string } }).location?.search;
  if (typeof search !== 'string' || search.length === 0) return false;
  return new URLSearchParams(search).get('test') === '1';
}

export function resolveAudioContext(
  explicit: BaseAudioContext | null | undefined,
  testMode: boolean,
): BaseAudioContext | null {
  if (explicit !== undefined) return explicit;
  if (testMode) return null;
  const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (typeof Ctor !== 'function') return null;
  try {
    return new Ctor({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
}

export function isRealtimeAudioContext(ctx: BaseAudioContext): ctx is AudioContext {
  return typeof (ctx as AudioContext).resume === 'function' && !('startRendering' in ctx);
}

export function stopAudioSource(s: AudioScheduledSourceNode): void {
  try {
    s.stop();
  } catch {
    // Already stopped or never started.
  }
  disconnectSafely(s);
}

export function disconnectSafely(n: AudioNode): void {
  try {
    n.disconnect();
  } catch {
    // Already disconnected.
  }
}
