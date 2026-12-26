/** Debug access gating: disabled under `?test=1`; hidden in live play until `0` is tapped 3× rapidly (or `?debug=1`). */
export const DEBUG_SLOT_ID = 'debug-slot-1';
export const DEBUG_REVEAL_TAPS = 3;
export const DEBUG_REVEAL_WINDOW_MS = 1200;
export const DEBUG_TRIGGER_KEY = '0';

let revealed = false;
const listeners = new Set<() => void>();

export function debugViewAvailable(
  search = typeof window === 'undefined' ? '' : window.location.search,
): boolean {
  return new URLSearchParams(search).get('test') !== '1';
}

export function isDebugButtonRevealed(
  search = typeof window === 'undefined' ? '' : window.location.search,
): boolean {
  if (!debugViewAvailable(search)) return false;
  if (revealed) return true;
  return new URLSearchParams(search).get('debug') === '1';
}

export function revealDebugButton(): void {
  if (revealed) return;
  revealed = true;
  for (const fn of listeners) fn();
}

export function resetDebugButtonReveal(): void {
  revealed = false;
}

export function onDebugButtonReveal(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function createRapidDebugRevealDetector(
  taps = DEBUG_REVEAL_TAPS,
  windowMs = DEBUG_REVEAL_WINDOW_MS,
): { tap(nowMs: number): boolean; reset(): void } {
  const times: number[] = [];
  return {
    tap(nowMs: number): boolean {
      times.push(nowMs);
      const cutoff = nowMs - windowMs;
      while (times.length > 0 && (times[0] as number) < cutoff) times.shift();
      if (times.length >= taps) {
        times.length = 0;
        return true;
      }
      return false;
    },
    reset(): void {
      times.length = 0;
    },
  };
}
