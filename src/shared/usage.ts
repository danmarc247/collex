/**
 * Session call counter for third-party library adapters.
 *
 * Lives in `src/shared` so both simulation adapters (`src/sim`) and engine adapters (`src/engine`)
 * share one counter without violating layer boundaries. Diagnostics only: a bounded Map that
 * the simulation never reads, so it cannot change a simulation result.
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
