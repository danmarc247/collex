/**
 * Session call counter for third-party library adapters.
 *
 * It lives under `src/sim` because simulation adapters (Sutra, Yuka, Kompute, rot-js) call
 * it and the simulation may not import from the engine or the game. It is diagnostics only: a
 * bounded Map that the simulation never reads, so it cannot change a result. The debug view's
 * library lab shows the counts (through `src/engine/libraryRegistry.ts`, which re-exports this).
 */

export const MAX_USAGE_ENTRIES = 128;

const usage = new Map<string, number>();

/** Counts one call of a library adapter entry point (cheap: one Map update, bounded by MAX_USAGE_ENTRIES). */
export function markUsed(pkg: string): void {
  const prev = usage.get(pkg);
  if (prev !== undefined) {
    usage.set(pkg, prev + 1);
    return;
  }
  if (usage.size < MAX_USAGE_ENTRIES) {
    usage.set(pkg, 1);
  }
}

/** Calls counted for `pkg` this session. */
export function usageCount(pkg: string): number {
  return usage.get(pkg) ?? 0;
}

/** Clears all recorded session usage counts (for tests and dev resets). */
export function resetUsage(): void {
  usage.clear();
}
