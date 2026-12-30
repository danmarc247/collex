export function stopSafely(s: AudioScheduledSourceNode | null): void {
  if (!s) return;
  try {
    s.stop();
  } catch {
    // never started or already stopped
  }
  try {
    s.disconnect();
  } catch {
    // already disconnected
  }
}

/** Resumes a realtime AudioContext without throwing; returns true when it runs. */
export async function resumeSafely(ctx: { state?: string; resume?(): Promise<void> }): Promise<boolean> {
  if (!ctx.resume || ctx.state === 'running') return true;
  try {
    await ctx.resume();
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export const isRealtime = (ctx: BaseAudioContext): ctx is AudioContext =>
  typeof (ctx as AudioContext).suspend === 'function' && !('startRendering' in ctx);
