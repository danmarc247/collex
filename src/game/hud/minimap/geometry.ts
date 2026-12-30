/**
 * Pure minimap geometry: no DOM, no canvas, no state. Shared by the radar, the overlay and the
 * unit tests (`tests/unit/hud/minimapGeometry.test.ts`).
 *
 * Conventions: world +x east, +z south (metres). The radar rotates with the camera azimuth `a`:
 * a world offset (dx, dz) lands at radar pixel offset (rx, ry) = R(a) * (dx, dz) * scale.
 * Rim angles are canvas angles: 0 at 3 o'clock, PI/2 at 6 o'clock.
 */
import { hexToWorld, worldToHex } from '../../../sim/core';

/** Discrete corner-radar zoom scales (px/m): wide, standard, close. */
export const RADAR_ZOOM_STEPS = [1.5, 2.4, 3.6] as const;
/** Default corner-radar zoom index (`2.4` px/m: 30 m around the player). */
export const RADAR_ZOOM_START = 1;
/** Euclidean arrival radius (metres) within which a custom player waypoint auto-clears. */
export const CUSTOM_WAYPOINT_ARRIVE_RADIUS = 3.5;
/** Live directional heading cone half-angle (radians). */
export const HEADING_CONE_HALF_ANGLE = 0.45;

export const GEOMETRY = {
  /** Default radar pixels per metre. */
  radarScale: RADAR_ZOOM_STEPS[RADAR_ZOOM_START],
  /** Discrete corner-radar zoom steps (px/m). */
  radarZoomSteps: RADAR_ZOOM_STEPS as readonly number[],
  /** Default corner-radar zoom step index. */
  radarZoomStart: RADAR_ZOOM_START,
  /** Gap between the canvas edge and the ring, CSS px (room for ticks and letters). */
  ringInset: 16,
  /** Pings fade out to `pingMinAlpha` at this distance and stop beyond it, metres. */
  pingMaxRange: 80,
  pingMinAlpha: 0.2,
  maxPings: 8,
  /** Overlay zoom multipliers of the fit-to-map scale. */
  zoomSteps: [1, 2, 4, 8] as readonly number[],
  /** Step the overlay opens at in a new Zone (x2: half the Zone across). */
  zoomStart: 1,
  /** An outpost is small and known: it opens whole. */
  zoomStartOutpost: 0,
  /** Share of the overlay the whole map fills at step 1. */
  fitMargin: 0.94,
  /** Pointer travel below this is a click, above it a drag, CSS px. */
  clickSlop: 4,
  /** Custom waypoint counts as reached within this distance, metres. */
  arriveRadius: CUSTOM_WAYPOINT_ARRIVE_RADIUS,
  /** Trail: a point every this many metres of travel, this many points kept. */
  trailStep: 0.75,
  trailPoints: 16,
} as const;

/** Radar radius in CSS px for a radar canvas of `size` CSS px. */
export function radarRadius(size: number): number {
  return size / 2 - GEOMETRY.ringInset;
}

/** Visible world radius of the radar, metres. */
export function radarRangeMetres(size: number, scale: number = GEOMETRY.radarScale): number {
  return radarRadius(size) / scale;
}

/** World offset to radar pixel offset, rotated by the camera azimuth. Writes into `out`. */
export function toRadar(
  dx: number,
  dz: number,
  azimuth: number,
  scale: number,
  out: { x: number; y: number } = { x: 0, y: 0 },
): { x: number; y: number } {
  const c = Math.cos(azimuth);
  const s = Math.sin(azimuth);
  out.x = (dx * c - dz * s) * scale;
  out.y = (dx * s + dz * c) * scale;
  return out;
}

/** Canvas angle of a world offset on the rotated radar (0 = 3 o'clock, PI/2 = 6 o'clock). */
export function rimAngle(dx: number, dz: number, azimuth: number): number {
  const c = Math.cos(azimuth);
  const s = Math.sin(azimuth);
  return Math.atan2(dx * s + dz * c, dx * c - dz * s);
}

/**
 * Ping opacity for a pack `dist` metres away on a radar covering `range` metres:
 * 1 at the rim, falling linearly to `pingMinAlpha` at `pingMaxRange`; 0 inside the radar or beyond.
 */
export function pingAlpha(dist: number, range: number): number {
  const max = GEOMETRY.pingMaxRange;
  if (dist <= range || dist > max) return 0;
  const t = (dist - range) / Math.max(1e-6, max - range);
  return 1 - (1 - GEOMETRY.pingMinAlpha) * t;
}

/** Next zoom step index after `delta` steps (clamped to the step table). */
export function stepZoom(index: number, delta: number): number {
  const n = GEOMETRY.zoomSteps.length;
  return Math.max(0, Math.min(n - 1, index + delta));
}

/** Step the map opens at in a new place. */
export function openingZoom(outpost: boolean): number {
  return outpost ? GEOMETRY.zoomStartOutpost : GEOMETRY.zoomStart;
}

/** The whole map is centred on itself; closer steps follow the player. */
export function mapCentre(zoom: number, me: { x: number; z: number }, worldW: number, worldH: number) {
  return GEOMETRY.zoomSteps[zoom] === 1 ? { cx: worldW / 2, cz: worldH / 2 } : { cx: me.x, cz: me.z };
}

export const zoomText = (zoom: number): string => `ZOOM ${zoom + 1}/${GEOMETRY.zoomSteps.length}`;

/** Pixels per metre that fit a world of `worldW` x `worldH` metres into `size` px. */
export function fitScale(size: number, worldW: number, worldH: number): number {
  return (size * GEOMETRY.fitMargin) / Math.max(1e-6, worldW, worldH);
}

/** North-up overlay view: world point (cx, cz) at the canvas centre, `ppm` pixels per metre. */
export interface OverlayView {
  cx: number;
  cz: number;
  ppm: number;
  size: number;
}

export function viewToPixel(v: OverlayView, x: number, z: number, out = { x: 0, y: 0 }) {
  out.x = v.size / 2 + (x - v.cx) * v.ppm;
  out.y = v.size / 2 + (z - v.cz) * v.ppm;
  return out;
}

export function pixelToWorld(v: OverlayView, px: number, py: number, out = { x: 0, z: 0 }) {
  out.x = v.cx + (px - v.size / 2) / v.ppm;
  out.z = v.cz + (py - v.size / 2) / v.ppm;
  return out;
}

/** Changes the scale of `v` to `ppm` while the world point under pixel (px, py) stays put. */
export function zoomAbout(v: OverlayView, ppm: number, px: number, py: number): OverlayView {
  const w = pixelToWorld(v, px, py);
  return {
    size: v.size,
    ppm,
    cx: w.x - (px - v.size / 2) / ppm,
    cz: w.z - (py - v.size / 2) / ppm,
  };
}

/** Pans the view by a pixel drag (dx, dy): content follows the pointer. */
export function panBy(v: OverlayView, dx: number, dy: number): OverlayView {
  return { ...v, cx: v.cx - dx / v.ppm, cz: v.cz - dy / v.ppm };
}

/** Overlay map size in CSS px for a window of w x h CSS px. */
export function overlaySize(w: number, h: number): number {
  return Math.round(Math.max(200, Math.min(720, Math.min(w * 0.6, h - 120))));
}

/** Hex cell under a world point and that cell's centre. */
export function snapToHex(x: number, z: number): { col: number; row: number; x: number; z: number } {
  const c = worldToHex(x, z);
  const p = hexToWorld(c.col, c.row);
  return { col: c.col, row: c.row, x: p.x, z: p.z };
}

/** Heading in whole degrees, 0 = north (-z), 90 = east, from a canvas-space facing angle. */
export function headingDegrees(dx: number, dz: number): number {
  const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  return Math.round((deg + 360) % 360) % 360;
}

/** Clamped next corner-radar zoom index after `delta` steps. */
export function stepRadarZoom(index: number, delta: number): number {
  const n = RADAR_ZOOM_STEPS.length;
  return Math.max(0, Math.min(n - 1, Math.trunc(index) + delta));
}

/** Corner-radar scale (px/m) for a discrete zoom step index. */
export function radarScaleForStep(index: number): number {
  const clamped = Math.max(0, Math.min(RADAR_ZOOM_STEPS.length - 1, Math.trunc(index)));
  return RADAR_ZOOM_STEPS[clamped] ?? GEOMETRY.radarScale;
}

/** Formats a world distance in metres for rim/header readouts (e.g. `42 m`). */
export function formatDistanceMetres(metres: number): string {
  const rounded = Math.max(0, Math.round(Number.isFinite(metres) ? metres : 0));
  return `${rounded} m`;
}

/** Unified active waypoint resolved for rim guidance and distance readout. */
export interface ActiveWaypoint {
  x: number;
  z: number;
  source: 'custom' | 'objective';
  label?: string;
  color?: string;
}

export interface RimPointerCandidate {
  x: number;
  z: number;
  rimPointer?: boolean;
  priority?: number;
  label?: string;
  color?: string;
}

/**
 * Resolves the active guidance waypoint:
 * 1. A custom player-placed pin always takes priority (`source: 'custom'`).
 * 2. Otherwise, the highest-priority provider marker with `rimPointer: true` (`source: 'objective'`).
 * 3. Otherwise, an open `exit` dot (`source: 'objective'`).
 */
export function resolveActiveWaypoint(
  customPin: { x: number; z: number; label?: string } | null | undefined,
  dots: readonly { x: number; z: number; kind: string }[] = [],
  providerMarkers: readonly RimPointerCandidate[] = [],
): ActiveWaypoint | null {
  if (customPin) {
    return {
      x: customPin.x,
      z: customPin.z,
      source: 'custom',
      label: customPin.label ?? 'WAYPOINT',
    };
  }
  let bestProvider: RimPointerCandidate | null = null;
  let bestPriority = Number.NEGATIVE_INFINITY;
  for (const m of providerMarkers) {
    if (!m.rimPointer) continue;
    const prio = m.priority ?? 0;
    if (prio >= bestPriority) {
      bestPriority = prio;
      bestProvider = m;
    }
  }
  if (bestProvider) {
    return {
      x: bestProvider.x,
      z: bestProvider.z,
      source: 'objective',
      label: bestProvider.label ?? 'OBJECTIVE',
      color: bestProvider.color,
    };
  }
  for (const d of dots) {
    if (d.kind === 'exit') {
      return { x: d.x, z: d.z, source: 'objective', label: 'EXIT' };
    }
  }
  return null;
}
