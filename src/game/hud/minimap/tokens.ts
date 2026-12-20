/**
 * Skinnable CSS custom property bridge (`--map-*`) for both DOM chrome and Canvas 2D painters.
 *
 * Reads computed styles once on mount or explicit theme refresh (never per frame) and falls back
 * cleanly to dark-noir defaults in headless/Node test environments.
 */

export interface MapTokens {
  frameBorder: string;
  discBg: string;
  tick: string;
  tickMid: string;
  north: string;
  coneFill: string;
  coneStroke: string;
  waypoint: string;
  waypointGlow: string;
  danger: string;
  neutral: string;
  panelBg: string;
  panelBorder: string;
  overlayAlpha: number;
}

export const DEFAULT_MAP_TOKENS: Readonly<MapTokens> = Object.freeze({
  frameBorder: 'rgba(255, 255, 255, 0.86)',
  discBg: '#000000',
  tick: 'rgba(255, 255, 255, 0.26)',
  tickMid: 'rgba(255, 255, 255, 0.5)',
  north: '#ff2442',
  coneFill: 'rgba(24, 224, 208, 0.14)',
  coneStroke: 'rgba(24, 224, 208, 0.55)',
  waypoint: '#18e0d0',
  waypointGlow: 'rgba(24, 224, 208, 0.35)',
  danger: '#ff2442',
  neutral: '#ffffff',
  panelBg: 'rgba(0, 0, 0, 0.86)',
  panelBorder: 'rgba(255, 255, 255, 0.32)',
  overlayAlpha: 0.55,
});

function readStringToken(style: CSSStyleDeclaration, prop: string, fallback: string): string {
  const raw = style.getPropertyValue(prop)?.trim();
  return raw ? raw : fallback;
}

function readAlphaToken(style: CSSStyleDeclaration, prop: string, fallback: number): number {
  const raw = style.getPropertyValue(prop)?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0.15, Math.min(1, n));
}

/** Reads `--map-*` custom properties from `el`, falling back to crisp dark-noir defaults. */
export function readMapTokens(el?: Element | null): MapTokens {
  if (!el || typeof getComputedStyle !== 'function') {
    return { ...DEFAULT_MAP_TOKENS };
  }
  try {
    const cs = getComputedStyle(el);
    return {
      frameBorder: readStringToken(cs, '--map-frame-border', DEFAULT_MAP_TOKENS.frameBorder),
      discBg: readStringToken(cs, '--map-disc-bg', DEFAULT_MAP_TOKENS.discBg),
      tick: readStringToken(cs, '--map-tick-color', DEFAULT_MAP_TOKENS.tick),
      tickMid: readStringToken(cs, '--map-tick-mid-color', DEFAULT_MAP_TOKENS.tickMid),
      north: readStringToken(cs, '--map-north-color', DEFAULT_MAP_TOKENS.north),
      coneFill: readStringToken(cs, '--map-cone-fill', DEFAULT_MAP_TOKENS.coneFill),
      coneStroke: readStringToken(cs, '--map-cone-stroke', DEFAULT_MAP_TOKENS.coneStroke),
      waypoint: readStringToken(cs, '--map-waypoint-color', DEFAULT_MAP_TOKENS.waypoint),
      waypointGlow: readStringToken(cs, '--map-waypoint-glow', DEFAULT_MAP_TOKENS.waypointGlow),
      danger: readStringToken(cs, '--map-danger-color', DEFAULT_MAP_TOKENS.danger),
      neutral: readStringToken(cs, '--map-neutral-color', DEFAULT_MAP_TOKENS.neutral),
      panelBg: readStringToken(cs, '--map-panel-bg', DEFAULT_MAP_TOKENS.panelBg),
      panelBorder: readStringToken(cs, '--map-panel-border', DEFAULT_MAP_TOKENS.panelBorder),
      overlayAlpha: readAlphaToken(cs, '--map-overlay-alpha', DEFAULT_MAP_TOKENS.overlayAlpha),
    };
  } catch {
    return { ...DEFAULT_MAP_TOKENS };
  }
}

export interface MapTokenCache {
  get(el?: Element | null, forceRefresh?: boolean): MapTokens;
  invalidate(): void;
}

/** Caches computed `--map-*` tokens so Canvas painters never trigger per-frame style recalculation. */
export function createMapTokenCache(): MapTokenCache {
  let cached: MapTokens | null = null;
  let cachedEl: Element | null | undefined;
  return {
    get(el?: Element | null, forceRefresh = false): MapTokens {
      if (!forceRefresh && cached && cachedEl === el) return cached;
      cachedEl = el;
      cached = readMapTokens(el);
      return cached;
    },
    invalidate(): void {
      cached = null;
    },
  };
}
