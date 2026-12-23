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
