import type { Part } from '../part';
import type { MinimapFeed, Waypoint } from './data';
import type { ActiveWaypoint } from './geometry';
import type { createOverlay } from './overlay';
import type { MapTokens } from './tokens';

export interface MinimapStats {
  radar: { count: number; ms: number };
  fog: { count: number; ms: number };
  fov: { count: number; ms: number };
  overlayMap: { count: number; ms: number };
  overlayLive: { count: number; ms: number };
}

export interface MinimapPart extends Part {
  toggleExpanded(): void;
  setExpanded(open: boolean): void;
  isExpanded(): boolean;
  /** HUD-side custom waypoint pin, or null. */
  waypoint(): Waypoint | null;
  route(): readonly { x: number; z: number }[];
  setWaypoint(w: Waypoint | null): void;
  /** Resolved active guidance waypoint (custom pin > rimPointer provider > exit). */
  activeWaypoint(): ActiveWaypoint | null;
  /** Discrete corner-radar zoom step index (0..2) and current scale (px/m). */
  radarZoomIndex(): number;
  radarScale(): number;
  zoomRadar(delta: number): void;
  /** Cached skinnable `--map-*` tokens and explicit refresh hook for theme changes. */
  tokens(): MapTokens;
  refreshTokens(): void;
  /** Redraw counters and total cost, for tests and the redraw budget. */
  stats(): MinimapStats;
  /** Rooms visited and total (non-corridor) this level. */
  visits(): { visited: number; total: number };
  trail(): { xs: readonly number[]; zs: readonly number[] };
  /** Fog state of a hex: 0 never seen, 1 remembered, 2 in view. */
  fogState(col: number, row: number): 0 | 1 | 2;
  /** Awake packs the minimap may show or ping (in view now or seen awake before). */
  knownPacks(): readonly { id: number }[];
  /** Zoom and placement helpers of the overlay, for tests. */
  overlay: ReturnType<typeof createOverlay>;
}

export interface MinimapOptions {
  onTravel?(target: Waypoint): void;
  /** The `[ATLAS N]` button of the Local Map header was activated. */
  onOpenAtlas?(): void;
  /** Clock in milliseconds for redraw throttling and pulse phase (defaults to `performance.now`). */
  now?: () => number;
}

export type { MinimapFeed };
