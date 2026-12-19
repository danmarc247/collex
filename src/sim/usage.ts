/**
 * Session call counter for third-party library adapters.
 *
 * It lives under `src/sim` because simulation adapters (Sutra, Yuka, Kompute, Labyrinthos) call
 * it and the simulation may not import from the engine or the game. It is diagnostics only: a
 * plain Map that the simulation never reads, so it cannot change a result. The debug view's
 * library lab shows the counts (through `src/engine/libraryRegistry.ts`, which re-exports this).
 */

const usage = new Map<string, number>();

/** Counts one call of a library adapter entry point (cheap: one Map update). */
export function markUsed(pkg: string): void {
  usage.set(pkg, (usage.get(pkg) ?? 0) + 1);
}

/** Calls counted for `pkg` this session. */
export function usageCount(pkg: string): number {
  return usage.get(pkg) ?? 0;
}
