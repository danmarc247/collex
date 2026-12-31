/**
 * Corner radar (ref-10 + ui-map-and-waypoint-system): skinnable `--map-*` disc, 1 px ring,
 * 60 hairline ticks, cardinal letters that turn with the camera, fog layer rotated under it,
 * vector trail, translucent + hairline live heading cone, entity/provider icons, rim pings
 * for awake packs, and unified active waypoint rim chevron.
 */

import { hexToWorld, worldToHex } from '../../../sim/core';
import type { HudState, MinimapDot } from '../state';
import { labelsFor } from '../strings';
import type { MinimapFeed, Waypoint } from './data';
import { packPings } from './data';
import { drawRadarStragglers } from './enemyPings';
import { drawFogIcon, drawFogMark } from './fogIcon';
import {
  type ActiveWaypoint,
  GEOMETRY,
  HEADING_CONE_HALF_ANGLE,
  radarRadius,
  radarRangeMetres,
  resolveActiveWaypoint,
  toRadar,
} from './geometry';
import { dotIcon, drawGuidedHalo, drawIcon, drawMarkerShape, drawPin, iconColorFor } from './icons';
import { drawMapGlyph } from './mapGlyph';
import type { MapMarker } from './registry';
import { drawRoute, type RoutePoints } from './routeLine';
import { type FogLayer, shownUnderFog } from './staticLayer';
import { DEFAULT_MAP_TOKENS, type MapTokens } from './tokens';

export interface RadarInput {
  s: HudState;
  feed: MinimapFeed;
  fog: FogLayer;
  trail: { xs: readonly number[]; zs: readonly number[] };
  waypoint: Waypoint | null;
  route?: RoutePoints;
  /** 0..1 phase for pulses; constant when reduced motion is on. */
  pulse: number;
  /** Dynamic corner radar zoom scale (px/m); defaults to `GEOMETRY.radarScale`. */
  radarScale?: number;
  /** Skinnable `--map-*` token palette; defaults to `DEFAULT_MAP_TOKENS`. */
  tokens?: MapTokens;
  /** Resolved active guidance waypoint (custom pin > rimPointer provider > exit). */
  activeWaypoint?: ActiveWaypoint | null;
  /** Fog-filtered markers from registered external providers. */
  providerMarkers?: readonly MapMarker[];
}

const CARDINAL_LETTERS: readonly (readonly [string, number, number])[] = [
  ['N', 0, -1],
  ['E', 1, 0],
  ['S', 0, 1],
  ['W', -1, 0],
];
const MOVING_DOTS = new Set(['enemy', 'elite', 'boss', 'pack']);

export function createRadarPainter() {
  let frame: HTMLCanvasElement | null = null;
  let frameKey = '';
  const p = { x: 0, y: 0 };
  const w = { x: 0, z: 0 };
  const hex = { col: 0, row: 0 };
  const farStragglers: number[] = [];
  const farGuided: number[] = [];

  /** Ring and ticks, cached per size, pixel ratio, and skinnable token colors. */
  function frameFor(size: number, dpr: number, tokens: MapTokens = DEFAULT_MAP_TOKENS): HTMLCanvasElement {
    const key = `${size}@${dpr}|${tokens.frameBorder}|${tokens.tick}|${tokens.tickMid}`;
    if (frame && frameKey === key) return frame;
    const c = frame ?? document.createElement('canvas');
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const g = c.getContext('2d');
    if (g) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, size, size);
      const half = size / 2;
      const r = radarRadius(size);
      g.strokeStyle = tokens.frameBorder;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(half, half, r, 0, Math.PI * 2);
      g.stroke();
      // Inner range ring at half radius, barely there.
      g.strokeStyle = 'rgba(255,255,255,0.08)';
      g.beginPath();
      g.arc(half, half, r * 0.5, 0, Math.PI * 2);
      g.stroke();
      for (let t = 0; t < 60; t++) {
        const th = (t / 60) * Math.PI * 2;
        const mid = t % 5 === 0;
        const r0 = r + 2;
        const r1 = r + (mid ? 5 : 3);
        g.strokeStyle = mid ? tokens.tickMid : tokens.tick;
        g.lineWidth = 0.75;
        g.beginPath();
        g.moveTo(half + Math.cos(th) * r0, half + Math.sin(th) * r0);
        g.lineTo(half + Math.cos(th) * r1, half + Math.sin(th) * r1);
        g.stroke();
      }
    }
    frame = c;
    frameKey = key;
    return c;
  }

  /** Draws one radar frame. `size` in CSS px; the canvas is already sized for `dpr`. */
  function draw(ctx: CanvasRenderingContext2D, size: number, dpr: number, inp: RadarInput): void {
    const { s, feed, fog, trail, waypoint } = inp;
    const tokens = inp.tokens ?? DEFAULT_MAP_TOKENS;
    const half = size / 2;
    const r = radarRadius(size);
    const sc = inp.radarScale ?? GEOMETRY.radarScale;
    const range = radarRangeMetres(size, sc);
    const a = s.azimuth;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const project = (dx: number, dz: number): void => {
      p.x = (dx * cosA - dz * sinA) * sc;
      p.y = (dx * sinA + dz * cosA) * sc;
    };
    const bearing = (dx: number, dz: number): number =>
      Math.atan2(dx * sinA + dz * cosA, dx * cosA - dz * sinA);
    const text = Math.max(0.75, Math.min(2, s.settings.textScale));
    const providerMarkers = inp.providerMarkers ?? [];

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // Disc and fog, clipped to the ring.
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, r, 0, Math.PI * 2);
    ctx.fillStyle = tokens.discBg;
    ctx.fill();
    ctx.clip();
    if (fog.canvas) {
      const k = sc / fog.ppm;
      ctx.setTransform(
        dpr * cosA * k,
        dpr * sinA * k,
        -dpr * sinA * k,
        dpr * cosA * k,
        dpr * (half - (cosA * s.me.x - sinA * s.me.z) * sc),
        dpr * (half - (sinA * s.me.x + cosA * s.me.z) * sc),
      );
      ctx.imageSmoothingEnabled = true;
      const radPx = range * fog.ppm + 2;
      const cxPx = s.me.x * fog.ppm;
      const czPx = s.me.z * fog.ppm;
      const sx = Math.max(0, Math.floor(cxPx - radPx));
      const sy = Math.max(0, Math.floor(czPx - radPx));
      const ex = Math.min(fog.canvas.width, Math.ceil(cxPx + radPx));
      const ey = Math.min(fog.canvas.height, Math.ceil(czPx + radPx));
      const sw = ex - sx;
      const sh = ey - sy;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(fog.canvas, sx, sy, sw, sh, sx, sy, sw, sh);
        if (fog.viewCanvas) ctx.drawImage(fog.viewCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // Vector trail: hairline segments fading toward the oldest point.
    const n = trail.xs.length;
    if (n > 0) {
      ctx.lineWidth = 1;
      let px = half;
      let py = half;
      for (let i = n - 1; i >= 0; i--) {
        project((trail.xs[i] as number) - s.me.x, (trail.zs[i] as number) - s.me.z);
        const alpha = 0.7 * ((i + 1) / n);
        ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(half + p.x, half + p.y);
        ctx.stroke();
        px = half + p.x;
        py = half + p.y;
      }
    }

    // Live heading directional cone: subtle translucent sector bounded by crisp hairlines.
    const fx = Math.cos(s.me.angle);
    const fz = Math.sin(s.me.angle);
    const head = bearing(fx, fz);
    const coneRadius = Math.min(34, r * 0.48);
    ctx.fillStyle = tokens.coneFill;
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, coneRadius, head - HEADING_CONE_HALF_ANGLE, head + HEADING_CONE_HALF_ANGLE);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = tokens.coneStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.lineTo(
      half + Math.cos(head - HEADING_CONE_HALF_ANGLE) * coneRadius,
      half + Math.sin(head - HEADING_CONE_HALF_ANGLE) * coneRadius,
    );
    ctx.moveTo(half, half);
    ctx.lineTo(
      half + Math.cos(head + HEADING_CONE_HALF_ANGLE) * coneRadius,
      half + Math.sin(head + HEADING_CONE_HALF_ANGLE) * coneRadius,
    );
    ctx.stroke();

    // Points of interest: anchor rooms (centre of the room rectangle), only once revealed.
    const maxR2 = (r - 3) ** 2;
    const inside = (x: number, y: number) => (x - half) ** 2 + (y - half) ** 2 <= maxR2;
    for (let i = 0; i < feed.rooms.length; i++) {
      const room = feed.rooms[i];
      if (!room || (!room.anchor && room.kind !== 'anchor')) continue;
      const col = room.x + Math.floor(room.w / 2);
      const row = room.y + Math.floor(room.h / 2);
      if (!fog.isRevealed(col, row)) continue;
      hexToWorld(col, row, w);
      project(w.x - s.me.x, w.z - s.me.z);
      if (inside(half + p.x, half + p.y)) {
        drawIcon(ctx, 'anchor', half + p.x, half + p.y, 1, iconColorFor('anchor', tokens));
      }
    }
    for (let i = 0; i < feed.crates.length; i++) {
      const c = feed.crates[i];
      if (!c) continue;
      worldToHex(c.x, c.z, hex);
      if (!fog.isRevealed(hex.col, hex.row)) continue;
      project(c.x - s.me.x, c.z - s.me.z);
      if (inside(half + p.x, half + p.y)) {
        drawFogIcon(
          ctx,
          fog,
          'crate',
          c,
          half + p.x,
          half + p.y,
          0.85,
          tokens,
          fog.isVisible(hex.col, hex.row),
        );
      }
    }

    const marks = labelsFor(s.decay).dots === 'marks';
    if (marks) {
      ctx.font = `${Math.max(12, Math.round(8 * text))}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
    }
    let exit: MinimapDot | null = null;
    farGuided.length = 0;
    for (let i = 0; i < s.dots.length; i++) {
      const d = s.dots[i];
      if (!d || (d.kind === 'drop' && (d.tier ?? 0) < 4)) continue;
      if (d.kind === 'exit') exit = d;
      worldToHex(d.x, d.z, hex);
      const visNow = fog.isVisible(hex.col, hex.row);
      if (!d.guided && (MOVING_DOTS.has(d.kind) ? !visNow : !visNow && !fog.isRevealed(hex.col, hex.row))) {
        continue;
      }
      project(d.x - s.me.x, d.z - s.me.z);
      const x = half + p.x;
      const y = half + p.y;
      if (!inside(x, y)) {
        if (d.guided) farGuided.push(bearing(d.x - s.me.x, d.z - s.me.z));
        continue;
      }
      if (d.guided) drawGuidedHalo(ctx, x, y, inp.pulse, tokens);
      if (marks && d.kind !== 'drop') drawFogMark(ctx, fog, d, x, y, tokens, d.guided ? true : visNow);
      else drawFogIcon(ctx, fog, dotIcon(d), d, x, y, 1, tokens, d.guided ? true : visNow);
      if (d.unread) drawPin(ctx, x, y, tokens);
    }
    // Seen elites and boss (also asleep), only while their cell is in view.
    for (let i = 0; i < feed.threats.length; i++) {
      const t = feed.threats[i];
      if (!t || !shownUnderFog(fog, t.kind, t.x, t.z)) continue;
      project(t.x - s.me.x, t.z - s.me.z);
      if (inside(half + p.x, half + p.y)) {
        drawIcon(ctx, t.kind, half + p.x, half + p.y, 1, iconColorFor(t.kind, tokens));
      }
    }
    // The last hostiles of a floor, also through the fog and beyond the rim.
    farStragglers.length = 0;
    drawRadarStragglers(
      { g: ctx, pulse: inp.pulse },
      feed.stragglers,
      { half, range, scale: sc, azimuth: a, me: s.me },
      iconColorFor('enemy', tokens),
      (angle) => void farStragglers.push(angle),
    );
    // Registered external provider markers (fog-filtered and priority-sorted).
    for (let i = 0; i < providerMarkers.length; i++) {
      const m = providerMarkers[i];
      if (!m) continue;
      project(m.x - s.me.x, m.z - s.me.z);
      const x = half + p.x;
      const y = half + p.y;
      if (!inside(x, y)) continue;
      const k = m.pulse ? 1 + 0.15 * inp.pulse : 1;
      drawMarkerShape(ctx, m.shape ?? 'diamond', x, y, k, m.color ?? tokens.waypoint);
    }
    const path = waypoint ? inp.route : feed.cleanupRoute;
    if (path?.length)
      drawRoute(
        ctx,
        path,
        fog,
        (x, z) => {
          const q = toRadar(x - s.me.x, z - s.me.z, a, sc);
          return { x: half + q.x, y: half + q.y };
        },
        waypoint ? tokens.waypoint : iconColorFor('enemy', tokens),
        s.settings.reducedMotion,
      );
    if (waypoint) {
      project(waypoint.x - s.me.x, waypoint.z - s.me.z);
      const wx = half + p.x;
      const wy = half + p.y;
      if (inside(wx, wy)) {
        ctx.fillStyle = tokens.waypointGlow;
        ctx.beginPath();
        ctx.arc(wx, wy, 7 + 2 * inp.pulse, 0, Math.PI * 2);
        ctx.fill();
        drawIcon(ctx, 'waypoint', wx, wy, 1 + 0.15 * inp.pulse, tokens.waypoint);
      }
    }

    drawMapGlyph(ctx, 'player', half, half, 12, tokens.neutral, head + Math.PI / 2);
    ctx.restore();

    // Ring and ticks (cached), heading arc, cardinal letters.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(frameFor(size, dpr, tokens), 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = tokens.neutral;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, r, head - 0.12, head + 0.12);
    ctx.stroke();

    ctx.font = `${Math.max(12, Math.round(8 * text))}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < CARDINAL_LETTERS.length; i++) {
      const entry = CARDINAL_LETTERS[i];
      if (!entry) continue;
      const [ch, dx, dz] = entry;
      const th = bearing(dx, dz);
      ctx.fillStyle = ch === 'N' ? tokens.north : 'rgba(255,255,255,0.62)';
      ctx.fillText(ch, half + Math.cos(th) * (r + 10), half + Math.sin(th) * (r + 10));
    }

    // Rim pings: outward chevrons for awake packs outside the radar.
    const pings = packPings(feed.packs, s.me, range);
    for (let i = 0; i < pings.length; i++) {
      const g = pings[i];
      if (!g) continue;
      const th = bearing(g.dx, g.dz);
      const alpha = g.alpha * (0.75 + 0.25 * inp.pulse);
      rimChevron(ctx, half, r - 4, th, `rgba(255,36,66,${alpha.toFixed(3)})`, true, 3.4);
    }

    for (let i = 0; i < farStragglers.length; i++) {
      rimChevron(ctx, half, r - 4, farStragglers[i] as number, 'rgb(255,36,66)', true, 4.2);
    }
    for (let i = 0; i < farGuided.length; i++) {
      rimChevron(ctx, half, r - 4, farGuided[i] as number, tokens.waypoint, true, 4.8);
    }

    // Unified active waypoint rim chevron (custom pin > rimPointer provider > exit).
    const active =
      inp.activeWaypoint !== undefined
        ? inp.activeWaypoint
        : resolveActiveWaypoint(waypoint, s.dots, providerMarkers);
    if (active) {
      const dx = active.x - s.me.x;
      const dz = active.z - s.me.z;
      if (Math.hypot(dx, dz) > range) {
        const th = bearing(dx, dz);
        const color = active.color ?? tokens.waypoint;
        rimChevron(ctx, half, r - 4, th, color, active.source === 'objective', 4.8);
      }
    }
    // Secondary subtle exit chevron when a custom pin currently owns primary guidance.
    if (exit && active && active.source === 'custom') {
      const dx = exit.x - s.me.x;
      const dz = exit.z - s.me.z;
      if (Math.hypot(dx, dz) > range) {
        const th = bearing(dx, dz);
        rimChevron(ctx, half, r - 4, th, tokens.waypoint, true, 3.4);
      }
    }
  }

  return { draw, frameFor };
}

/** Outward chevron on the rim at canvas angle `th`. */
function rimChevron(
  ctx: CanvasRenderingContext2D,
  half: number,
  rr: number,
  th: number,
  color: string,
  filled: boolean,
  s: number,
): void {
  const c = Math.cos(th);
  const sn = Math.sin(th);
  const tipX = half + c * (rr + s * 0.6);
  const tipY = half + sn * (rr + s * 0.6);
  const bx = half + c * (rr - s * 0.8);
  const by = half + sn * (rr - s * 0.8);
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(bx - sn * s, by + c * s);
  ctx.lineTo(bx + sn * s, by - c * s);
  ctx.closePath();
  ctx.lineWidth = 1.25;
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
