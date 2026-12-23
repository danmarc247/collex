import type { StationKind } from '../../sim/level';

/** Stations that have a `greet_<station>` knot. */
export const GREETING_STATIONS: readonly StationKind[] = [
  'merchant',
  'gaffer',
  'supervisor',
  'vending',
  'proptable',
  'dubbing',
  'gate',
];

/**
 * Outpost-04 (Sector I / hubDepth 0) default greeting knot overrides so Dr. Maren Solis
 * and Vesper Kroll route to their Sector I greeting knots (`greet_solis`, `greet_kroll`)
 * while preserving `greet_gaffer` and `greet_supervisor` for deeper hubs.
 */
export const OUTPOST04_GREETING_KNOTS: Readonly<Partial<Record<StationKind, string>>> = Object.freeze({
  gaffer: 'greet_solis',
  supervisor: 'greet_kroll',
});

/**
 * Knot prefix of the station greetings, by hub depth. Outpost-04 (depth 0) uses the plain
 * `greet_<station>` knots with the overrides above; every later outpost has its own seven.
 */
export const OUTPOST_GREETING_PREFIXES: readonly string[] = Object.freeze([
  'greet',
  'greet_foundry',
  'greet_gallery',
  'greet_bleach',
  'greet_collapse',
]);

/** Hub depth of the last outpost. */
export const LAST_OUTPOST_DEPTH = OUTPOST_GREETING_PREFIXES.length - 1;

/** True for a greeting that belongs to one outpost, false for the generic `greet_<station>` knots. */
export function isOutpostGreetingKnot(knotOrLineId: string): boolean {
  return OUTPOST_GREETING_PREFIXES.slice(1).some((prefix) => knotOrLineId.startsWith(`${prefix}_`));
}

/**
 * Resolves the default greeting knot for `station` at `hubDepth`:
 * - Outpost-04 (`hubDepth <= 0`): `greet_solis` / `greet_kroll` for `gaffer` / `supervisor`, else `greet_<station>`.
 * - Outposts II to V (`hubDepth` 1 to 4): `greet_{foundry,gallery,bleach,collapse}_<station>`.
 * - Deeper values use the last outpost.
 */
export function resolveGreetingKnot(station: StationKind, hubDepth = 0): string | null {
  if (!GREETING_STATIONS.includes(station)) return null;
  if (hubDepth <= 0) return OUTPOST04_GREETING_KNOTS[station] ?? `greet_${station}`;
  const prefix = OUTPOST_GREETING_PREFIXES[Math.min(hubDepth, LAST_OUTPOST_DEPTH)];
  return `${prefix}_${station}`;
}
