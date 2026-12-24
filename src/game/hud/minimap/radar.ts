/**
 * Corner radar (ref-10 + ui-map-and-waypoint-system): skinnable `--map-*` disc, 1 px ring,
 * 60 hairline ticks, cardinal letters that turn with the camera, fog layer rotated under it,
 * vector trail, translucent + hairline live heading cone, entity/provider icons, rim pings
 * for awake packs, and unified active waypoint rim chevron.
 */

import { hexToWorld } from '../../../sim/core';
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
  rimAngle,
  toRadar,
} from './geometry';
import { dotIcon, drawIcon, drawMarkerShape, drawPin, iconColorFor } from './icons';
import { drawMapGlyph } from './mapGlyph';
import type { MapMarker } from './registry';
import { drawRoute, type RoutePoints } from './routeLine';
import { type FogLayer, shownUnderFog } from './staticLayer';
import { DEFAULT_MAP_TOKENS, type MapTokens } from './tokens';

export const RADAR = {
  /** Never-seen fog is pure black. */
  disc: DEFAULT_MAP_TOKENS.discBg,
  ring: DEFAULT_MAP_TOKENS.frameBorder,
  tick: DEFAULT_MAP_TOKENS.tick,
  tickMid: DEFAULT_MAP_TOKENS.tickMid,
  north: DEFAULT_MAP_TOKENS.north,
  trail: '255,255,255',
  ping: '255,36,66',
} as const;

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

export function createRadarPainter() {
  let frame: HTMLCanvasElement | null = null;
  let frameKey = '';
  const p = { x: 0, y: 0 };
  const w = { x: 0, z: 0 };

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
      const c = Math.cos(a);
      const sn = Math.sin(a);
      ctx.setTransform(
        dpr * c * k,
        dpr * sn * k,
        -dpr * sn * k,
        dpr * c * k,
        dpr * (half - (c * s.me.x - sn * s.me.z) * sc),
        dpr * (half - (sn * s.me.x + c * s.me.z) * sc),
      );
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(fog.canvas, 0, 0);
      if (fog.viewCanvas) ctx.drawImage(fog.viewCanvas, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // Vector trail: hairline segments fading toward the oldest point.
    const n = trail.xs.length;
    if (n > 0) {
      ctx.lineWidth = 1;
      let px = half;
      let py = half;
      for (let i = n - 1; i >= 0; i--) {
        toRadar((trail.xs[i] as number) - s.me.x, (trail.zs[i] as number) - s.me.z, a, sc, p);
        const alpha = 0.7 * ((i + 1) / n);
        ctx.strokeStyle = `rgba(${RADAR.trail},${alpha.toFixed(3)})`;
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
    const head = rimAngle(fx, fz, a);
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
    for (const off of [-HEADING_CONE_HALF_ANGLE, HEADING_CONE_HALF_ANGLE]) {
      ctx.moveTo(half, half);
      ctx.lineTo(half + Math.cos(head + off) * coneRadius, half + Math.sin(head + off) * coneRadius);
    }
    ctx.stroke();

    // Points of interest: anchor rooms (centre of the room rectangle), only once revealed.
    const inside = (x: number, y: number) => (x - half) ** 2 + (y - half) ** 2 <= (r - 3) ** 2;
    for (const room of feed.rooms) {
      if (!room.anchor && room.kind !== 'anchor') continue;
      const col = room.x + Math.floor(room.w / 2);
      const row = room.y + Math.floor(room.h / 2);
      if (!fog.isRevealed(col, row)) continue;
      hexToWorld(col, row, w);
      toRadar(w.x - s.me.x, w.z - s.me.z, a, sc, p);
      if (inside(half + p.x, half + p.y)) {
        drawIcon(ctx, 'anchor', half + p.x, half + p.y, 1, iconColorFor('anchor', tokens));
      }
    }
    for (const c of feed.crates) {
      if (!shownUnderFog(fog, 'crate', c.x, c.z)) continue;
      toRadar(c.x - s.me.x, c.z - s.me.z, a, sc, p);
      if (inside(half + p.x, half + p.y)) {
        drawFogIcon(ctx, fog, 'crate', c, half + p.x, half + p.y, 0.85, tokens);
      }
    }

    const marks = labelsFor(s.decay).dots === 'marks';
    if (marks) {
      ctx.font = `${Math.max(12, Math.round(8 * text))}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
    }
    let exit: MinimapDot | null = null;
    for (const d of s.dots) {
      if (d.kind === 'exit') exit = d;
      if (!shownUnderFog(fog, d.kind, d.x, d.z)) continue;
      toRadar(d.x - s.me.x, d.z - s.me.z, a, sc, p);
      const x = half + p.x;
      const y = half + p.y;
      if (!inside(x, y)) continue;
      if (marks) drawFogMark(ctx, fog, d, x, y, tokens);
      else drawFogIcon(ctx, fog, dotIcon(d), d, x, y, 1, tokens);
      if (d.unread) drawPin(ctx, x, y, tokens);
    }
    // Seen elites and boss (also asleep), only while their cell is in view.
    for (const t of feed.threats) {
      if (!shownUnderFog(fog, t.kind, t.x, t.z)) continue;
      toRadar(t.x - s.me.x, t.z - s.me.z, a, sc, p);
      if (inside(half + p.x, half + p.y)) {
        drawIcon(ctx, t.kind, half + p.x, half + p.y, 1, iconColorFor(t.kind, tokens));
      }
    }
    // The last hostiles of a floor, also through the fog and beyond the rim.
    const farStragglers: number[] = [];
    drawRadarStragglers(
      { g: ctx, pulse: inp.pulse },
      feed.stragglers,
      { half, range, scale: sc, azimuth: a, me: s.me },
      iconColorFor('enemy', tokens),
      (angle) => void farStragglers.push(angle),
    );
    // Registered external provider markers (fog-filtered and priority-sorted).
    for (const m of providerMarkers) {
      toRadar(m.x - s.me.x, m.z - s.me.z, a, sc, p);
      const x = half + p.x;
      const y = half + p.y;
      if (!inside(x, y)) continue;
      const k = m.pulse ? 1 + 0.15 * inp.pulse : 1;
      drawMarkerShape(ctx, m.shape ?? 'diamond', x, y, k, m.color ?? tokens.waypoint);
    }
    if (waypoint) {
      if (inp.route)
        drawRoute(
          ctx,
          inp.route,
          fog,
          (x, z) => {
            const q = toRadar(x - s.me.x, z - s.me.z, a, sc);
            return { x: half + q.x, y: half + q.y };
          },
          tokens.waypoint,
          s.settings.reducedMotion,
        );
      toRadar(waypoint.x - s.me.x, waypoint.z - s.me.z, a, sc, p);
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
    const letters: [string, number, number][] = [
      ['N', 0, -1],
      ['E', 1, 0],
      ['S', 0, 1],
      ['W', -1, 0],
    ];
    for (const [ch, dx, dz] of letters) {
      const th = rimAngle(dx, dz, a);
      ctx.fillStyle = ch === 'N' ? tokens.north : 'rgba(255,255,255,0.62)';
      ctx.fillText(ch, half + Math.cos(th) * (r + 10), half + Math.sin(th) * (r + 10));
    }

    // Rim pings: outward chevrons for awake packs outside the radar.
    for (const g of packPings(feed.packs, s.me, range)) {
      const th = rimAngle(g.dx, g.dz, a);
      const alpha = g.alpha * (0.75 + 0.25 * inp.pulse);
      rimChevron(ctx, half, r - 4, th, `rgba(${RADAR.ping},${alpha.toFixed(3)})`, true, 3.4);
    }

    for (const th of farStragglers) rimChevron(ctx, half, r - 4, th, `rgb(${RADAR.ping})`, true, 4.2);

    // Unified active waypoint rim chevron (custom pin > rimPointer provider > exit).
    const active =
      inp.activeWaypoint !== undefined
        ? inp.activeWaypoint
        : resolveActiveWaypoint(waypoint, s.dots, providerMarkers);
    if (active) {
      const dx = active.x - s.me.x;
      const dz = active.z - s.me.z;
      if (Math.hypot(dx, dz) > range) {
        const th = rimAngle(dx, dz, a);
        const color = active.color ?? tokens.waypoint;
        rimChevron(ctx, half, r - 4, th, color, active.source === 'objective', 4.8);
      }
    }
    // Secondary subtle exit chevron when a custom pin currently owns primary guidance.
    if (exit && active && active.source === 'custom') {
      const dx = exit.x - s.me.x;
      const dz = exit.z - s.me.z;
      if (Math.hypot(dx, dz) > range) {
        const th = rimAngle(dx, dz, a);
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
