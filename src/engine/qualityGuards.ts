/**
 * Quality & compliance guards for vertical-slice acceptance:
 * 1. Rec.709 exposure/luminance guard (`GAME.md`, Look -> Exposure guard).
 * 2. Act I tone hygiene scanner (no leaked film-set or fantasy terminology).
 * 3. Computed typography floor verifier (`>= 12px` across Act I overlays).
 *
 * Pure deterministic TypeScript (no `three`, no DOM, no `Math.random`).
 */

export const EXPOSURE_GUARD = {
  minMean: 90,
  maxMean: 160,
  maxClippedPct: 1,
  maxCrushedPct: 2,
  clippedThreshold: 252,
  crushedThreshold: 3,
} as const;

export const DEFAULT_FONT_FLOOR_PX = 12;

export const BANNED_ACT1_FILM_SET_TERMS = [
  'greenroom',
  'director',
  'soundstage',
  'clapperboard',
  'box office',
  'film set',
] as const;

export const BANNED_ACT1_FANTASY_TERMS = [
  'mana',
  'wizard',
  'sorcerer',
  'goblin',
  'dragon',
  'paladin',
] as const;

export const BANNED_ACT1_TERMS = [...BANNED_ACT1_FILM_SET_TERMS, ...BANNED_ACT1_FANTASY_TERMS] as const;

export interface ExposureMetrics {
  pixelCount: number;
  meanLuminance: number;
  clippedCount: number;
  crushedCount: number;
  clippedPct: number;
  crushedPct: number;
  passes: boolean;
}

export interface BannedTermScanResult {
  clean: boolean;
  matches: string[];
}

export interface FontFloorViolation {
  index: number;
  computedPx: number;
  floorPx: number;
}

export interface FontFloorReport {
  passes: boolean;
  floorPx: number;
  checkedCount: number;
  minPx: number | null;
  violations: FontFloorViolation[];
}

const SCALED_CLIPPED_THRESHOLD = EXPOSURE_GUARD.clippedThreshold * 10_000;
const SCALED_CRUSHED_THRESHOLD = EXPOSURE_GUARD.crushedThreshold * 10_000;

interface TermMatcher {
  term: string;
  pattern: RegExp;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const BANNED_TERM_MATCHERS: readonly TermMatcher[] = BANNED_ACT1_TERMS.map((term) => {
  const parts = term.split(/\s+/).map(escapeRegex);
  return {
    term,
    pattern: new RegExp(`\\b${parts.join('\\s+')}\\b`, 'i'),
  };
});

/**
 * Computes Rec.709 luminance mean (0..255), clipped highlight percentage (>= 252),
 * crushed shadow percentage (<= 3), and pass/fail status against `GAME.md` exposure guards.
 */
export function measureExposureMetrics(rgba: Uint8Array | Uint8ClampedArray): ExposureMetrics {
  if (rgba.length % 4 !== 0) {
    throw new RangeError(`RGBA buffer length must be a multiple of 4, got ${rgba.length}`);
  }

  const pixelCount = rgba.length / 4;
  if (pixelCount === 0) {
    return {
      pixelCount: 0,
      meanLuminance: 0,
      clippedCount: 0,
      crushedCount: 0,
      clippedPct: 0,
      crushedPct: 0,
      passes: false,
    };
  }

  // Exact scaled Rec.709 integer weights (0.2126, 0.7152, 0.0722 * 10_000) prevent boundary drift.
  let totalScaledLum = 0;
  let clippedCount = 0;
  let crushedCount = 0;

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    const scaledLum = 2126 * r + 7152 * g + 722 * b;

    totalScaledLum += scaledLum;
    if (scaledLum >= SCALED_CLIPPED_THRESHOLD) clippedCount++;
    if (scaledLum <= SCALED_CRUSHED_THRESHOLD) crushedCount++;
  }

  const meanLuminance = totalScaledLum / (pixelCount * 10_000);
  const clippedPct = (clippedCount / pixelCount) * 100;
  const crushedPct = (crushedCount / pixelCount) * 100;

  const passes =
    meanLuminance >= EXPOSURE_GUARD.minMean &&
    meanLuminance <= EXPOSURE_GUARD.maxMean &&
    clippedPct < EXPOSURE_GUARD.maxClippedPct &&
    crushedPct < EXPOSURE_GUARD.maxCrushedPct;

  return {
    pixelCount,
    meanLuminance,
    clippedCount,
    crushedCount,
    clippedPct,
    crushedPct,
    passes,
  };
}

/**
 * Case-insensitive word-boundary scan for banned Act I film-set and fantasy terms.
 */
export function scanBannedAct1Terms(text: string): BannedTermScanResult {
  const matches: string[] = [];
  for (const { term, pattern } of BANNED_TERM_MATCHERS) {
    if (pattern.test(text)) matches.push(term);
  }
  return {
    clean: matches.length === 0,
    matches,
  };
}

/**
 * Verifies every computed CSS font size (px) meets `>= floorPx` and reports any violations.
 */
export function verifyFontFloorPx(
  computedPxList: readonly number[],
  floorPx = DEFAULT_FONT_FLOOR_PX,
): FontFloorReport {
  if (!Number.isFinite(floorPx) || floorPx < 0) {
    throw new RangeError(`floorPx must be a non-negative finite number, got ${floorPx}`);
  }

  const violations: FontFloorViolation[] = [];
  let minPx: number | null = null;

  for (let index = 0; index < computedPxList.length; index++) {
    const computedPx = computedPxList[index];
    if (computedPx === undefined || !Number.isFinite(computedPx)) {
      violations.push({
        index,
        computedPx: computedPx ?? Number.NaN,
        floorPx,
      });
      continue;
    }

    minPx = minPx === null ? computedPx : Math.min(minPx, computedPx);
    if (computedPx < floorPx) {
      violations.push({ index, computedPx, floorPx });
    }
  }

  return {
    passes: violations.length === 0,
    floorPx,
    checkedCount: computedPxList.length,
    minPx,
    violations,
  };
}
