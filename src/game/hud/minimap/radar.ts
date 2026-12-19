/**
 * Corner radar (ref-10): pitch-black disc, one 1 px ring, 60 hairline ticks, cardinal letters
 * that turn with the camera, the fog layer rotated under it, a vector trail ending in the
 * player's pinpoint, icons, rim pings for awake packs and rim pointers for the exit and the
 * waypoint. The ring and ticks are cached in a frame canvas; everything else is drawn per redraw.
 */
import { hexToWorld } from '../../../sim/hex';
import type { HudState, MinimapDot } from '../state';
import { labelsFor } from '../strings';
import type { MinimapFeed, Waypoint } from './data';
import { packPings } from './data';
import { GEOMETRY, radarRadius, radarRangeMetres, rimAngle, toRadar } from './geometry';
import { dotIcon, drawIcon, drawMark, type IconKind } from './icons';
import { type FogLayer, shownUnderFog } from './staticLayer';

export const RADAR = {
  /** Never-seen fog is pure black. */
  disc: '#000000',
  ring: 'rgba(255,255,255,0.86)',
  tick: 'rgba(255,255,255,0.26)',
  tickMid: 'rgba(255,255,255,0.5)',
  north: '#ff2442',
  trail: '255,255,255',
  ping: '255,36,66',
} as const;

export interface RadarInput {
  s: HudState;
  feed: MinimapFeed;
  fog: FogLayer;
  trail: { xs: readonly number[]; zs: readonly number[] };
  waypoint: Waypoint | null;
  /** 0..1 phase for pulses; constant when reduced motion is on. */
  pulse: number;
}

export function createRadarPainter() {
  let frame: HTMLCanvasElement | null = null;
  let frameKey = '';
  const p = { x: 0, y: 0 };
  const w = { x: 0, z: 0 };

  /** Ring and ticks, cached per size and pixel ratio. */
  function frameFor(size: number, dpr: number): HTMLCanvasElement {
    const key = `${size}@${dpr}`;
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
      g.strokeStyle = RADAR.ring;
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
        g.strokeStyle = mid ? RADAR.tickMid : RADAR.tick;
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
    const half = size / 2;
    const r = radarRadius(size);
    const range = radarRangeMetres(size);
    const sc = GEOMETRY.radarScale;
    const a = s.azimuth;
    const text = Math.max(0.75, Math.min(2, s.settings.textScale));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // Disc and fog, clipped to the ring.
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, r, 0, Math.PI * 2);
    ctx.fillStyle = RADAR.disc;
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

    // Sight cone as two hairlines (no filled blob).
    const fx = Math.cos(s.me.angle);
    const fz = Math.sin(s.me.angle);
    toRadar(fx, fz, a, 1, p);
    const head = Math.atan2(p.y, p.x);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    for (const off of [-0.45, 0.45]) {
      ctx.moveTo(half, half);
      ctx.lineTo(half + Math.cos(head + off) * 30, half + Math.sin(head + off) * 30);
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
      if (inside(half + p.x, half + p.y)) drawIcon(ctx, 'anchor', half + p.x, half + p.y);
    }
    for (const c of feed.crates) {
      if (!shownUnderFog(fog, 'crate', c.x, c.z)) continue;
      toRadar(c.x - s.me.x, c.z - s.me.z, a, sc, p);
      if (inside(half + p.x, half + p.y)) drawIcon(ctx, 'crate', half + p.x, half + p.y, 0.85);
    }

    const marks = labelsFor(s.decay).dots === 'marks';
    if (marks) {
      ctx.font = `${Math.round(8 * text)}px "IBM Plex Mono", monospace`;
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
      if (marks) drawMark(ctx, d, x, y);
      else drawIcon(ctx, dotIcon(d), x, y);
    }
    // Seen elites and boss (also asleep), only while their cell is in view.
    for (const t of feed.threats) {
      if (!shownUnderFog(fog, t.kind, t.x, t.z)) continue;
      toRadar(t.x - s.me.x, t.z - s.me.z, a, sc, p);
      if (inside(half + p.x, half + p.y)) drawIcon(ctx, t.kind, half + p.x, half + p.y);
    }
    if (waypoint) {
      toRadar(waypoint.x - s.me.x, waypoint.z - s.me.z, a, sc, p);
      if (inside(half + p.x, half + p.y))
        drawIcon(ctx, 'waypoint', half + p.x, half + p.y, 1 + 0.15 * inp.pulse);
    }

    // Player: heading hairline and pinpoint.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.lineTo(half + Math.cos(head) * 10, half + Math.sin(head) * 10);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(half, half, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Ring and ticks (cached), heading arc, cardinal letters.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(frameFor(size, dpr), 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, r, head - 0.12, head + 0.12);
    ctx.stroke();

    ctx.font = `${Math.round(8 * text)}px "IBM Plex Mono", monospace`;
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
      ctx.fillStyle = ch === 'N' ? RADAR.north : 'rgba(255,255,255,0.62)';
      ctx.fillText(ch, half + Math.cos(th) * (r + 10), half + Math.sin(th) * (r + 10));
    }

    // Rim pings: outward chevrons for awake packs outside the radar.
    for (const g of packPings(feed.packs, s.me, range)) {
      const th = rimAngle(g.dx, g.dz, a);
      const alpha = g.alpha * (0.75 + 0.25 * inp.pulse);
      rimChevron(ctx, half, r - 4, th, `rgba(${RADAR.ping},${alpha.toFixed(3)})`, true, 3.4);
    }
    // Rim pointers: exit (filled) and waypoint (hollow), when outside.
    const pointer = (x: number, z: number, kind: IconKind) => {
      const dx = x - s.me.x;
      const dz = z - s.me.z;
      if (Math.hypot(dx, dz) <= range) return;
      const th = rimAngle(dx, dz, a);
      rimChevron(ctx, half, r - 4, th, '#18e0d0', kind === 'exit', 4.6);
    };
    if (exit) pointer(exit.x, exit.z, 'exit');
    if (waypoint) pointer(waypoint.x, waypoint.z, 'waypoint');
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
  ctx.lineWidth = 1;
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
