/**
 * Session call counter for third-party library adapters.
 *
 * Canonical implementation lives in `src/shared/usage.ts` so both simulation adapters (`src/sim`)
 * and engine adapters (`src/engine`) share one counter without violating layer boundaries.
 */
export { MAX_USAGE_ENTRIES, markUsed, resetUsage, usageCount } from '../shared/usage';
