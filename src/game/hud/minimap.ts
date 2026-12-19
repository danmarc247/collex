/**
 * Minimap: one 2D canvas. The level grid is rendered once per map revision to an offscreen
 * canvas (1 px per 1 m cell) and drawn each frame rotated by the camera azimuth so that up on
 * the minimap is up on screen. Dots use different SHAPES per kind; at high decay they turn
 * into text stage marks.
 *
 * Rotation convention: a world offset (dx, dz) from the player maps to the screen by
 * x' = dx cos a - dz sin a, y' = dx sin a + dz cos a with a = azimuth. If the game's
 * camera turns the other way, flip MINIMAP.rotationSign.
 */
import { HEX_CORNER_X, HEX_CORNER_Z, hexToWorld, hexWorldBounds } from '../../sim/hex';
import { h } from './dom';
import type { Part } from './part';
import type { HudState, MinimapDot } from './state';
import { labelsFor, STAGE_MARKS } from './strings';

export const MINIMAP = {
  size: 168,
  /** Pixels per metre. */
  scale: 4,
  rotationSign: 1,
  floor: '#1a1c20',
  wall: '#52565f',
  void: '#000000',
  me: '#ffffff',
  colors: { enemy: '#ff2442', elite: '#ff2442', drop: '#ffffff', station: '#b8f0ff', exit: '#ffffff' },
} as const;

function drawShape(ctx: CanvasRenderingContext2D, kind: MinimapDot['kind'], x: number, y: number): void {
  ctx.fillStyle = MINIMAP.colors[kind];
  ctx.strokeStyle = MINIMAP.colors[kind];
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  switch (kind) {
    case 'enemy': // triangle
      ctx.moveTo(x, y - 3.5);
      ctx.lineTo(x + 3.2, y + 2.8);
      ctx.lineTo(x - 3.2, y + 2.8);
      ctx.closePath();
      ctx.fill();
      break;
    case 'elite': // diamond with ring
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#07090c';
      ctx.stroke();
      break;
    case 'drop': // small circle
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'station': // hollow square
      ctx.rect(x - 3.5, y - 3.5, 7, 7);
      ctx.stroke();
      break;
    case 'exit': // plus sign
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 4, y);
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x, y + 4);
      ctx.stroke();
      break;
  }
}

export function createMinimap(): Part {
  const size = MINIMAP.size;
  const canvas = h('canvas', {
    class: 'minimap-canvas',
    width: size,
    height: size,
    role: 'img',
    'aria-label': 'minimap',
    'data-testid': 'hud-minimap',
  });
  const el = h('div', { class: 'minimap' }, canvas);
  const ctx = canvas.getContext('2d');
  let cacheRev = -1;
  let cacheKey = '';
  let cache: HTMLCanvasElement | null = null;
  let cachePpm = 4;
  let lastDrawMs = 0;

  function rebuild(s: HudState): void {
    const { w, h: ht, tiles } = s.map;
    if (w <= 0 || ht <= 0) {
      cache = null;
      return;
    }
    cachePpm = Math.max(w, ht) > 96 ? 2 : 4;
    const { worldW, worldH } = hexWorldBounds(w, ht);
    const c = document.createElement('canvas');
    c.width = Math.max(4, Math.ceil(worldW * cachePpm));
    c.height = Math.max(4, Math.ceil(worldH * cachePpm));
    const cx = c.getContext('2d');
    if (!cx) return;
    cx.fillStyle = MINIMAP.void;
    cx.fillRect(0, 0, c.width, c.height);
    const pt = { x: 0, z: 0 };
    const traceHex = (col: number, row: number) => {
      hexToWorld(col, row, pt);
      for (let k = 0; k < 6; k++) {
        const px = (pt.x + (HEX_CORNER_X[k] as number)) * cachePpm;
        const py = (pt.z + (HEX_CORNER_Z[k] as number)) * cachePpm;
        if (k === 0) cx.moveTo(px, py);
        else cx.lineTo(px, py);
      }
      cx.closePath();
    };
    // Batch all floor hexes into ONE draw call, then all wall hexes into ONE draw call (15x faster on macro maps).
    cx.fillStyle = MINIMAP.floor;
    cx.beginPath();
    for (let row = 0; row < ht; row++) {
      for (let col = 0; col < w; col++) {
        if ((tiles[row * w + col] ?? 0) === 1) traceHex(col, row);
      }
    }
    cx.fill();
    cx.fillStyle = MINIMAP.wall;
    cx.beginPath();
    for (let row = 0; row < ht; row++) {
      for (let col = 0; col < w; col++) {
        if ((tiles[row * w + col] ?? 0) === 2) traceHex(col, row);
      }
    }
    cx.fill();
    cache = c;
  }

  return {
    el,
    update(s) {
      if (!ctx) return;
      const key = `${s.map.w}x${s.map.h}`;
      const changed = s.map.rev !== cacheRev || key !== cacheKey;
      if (changed) {
        cacheRev = s.map.rev;
        cacheKey = key;
        rebuild(s);
      }
      const now = performance.now();
      if (!changed && now - lastDrawMs < 45) return;
      lastDrawMs = now;
      const sc = MINIMAP.scale;
      const a = s.azimuth * MINIMAP.rotationSign;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const half = size / 2;
      const radius = half - 14;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // Circular telemetry radar clip (ref-10.png).
      ctx.save();
      ctx.beginPath();
      ctx.arc(half, half, radius, 0, Math.PI * 2);
      ctx.fillStyle = MINIMAP.void;
      ctx.fill();
      ctx.clip();

      if (cache) {
        ctx.imageSmoothingEnabled = true;
        const k = sc / cachePpm;
        ctx.setTransform(
          cos * k,
          sin * k,
          -sin * k,
          cos * k,
          half - (cos * s.me.x - sin * s.me.z) * sc,
          half - (sin * s.me.x + cos * s.me.z) * sc,
        );
        ctx.drawImage(cache, 0, 0);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }

      // Subtle crosshair & inner telemetry ring.
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(half, half, radius * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      const marks = labelsFor(s.decay).dots === 'marks';
      if (marks) {
        ctx.font = '8px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
      }
      for (const d of s.dots) {
        const dx = d.x - s.me.x;
        const dz = d.z - s.me.z;
        const rx = (dx * cos - dz * sin) * sc;
        const ry = (dx * sin + dz * cos) * sc;
        if (rx * rx + ry * ry > (radius - 2) * (radius - 2)) continue;
        const x = half + rx;
        const y = half + ry;
        if (marks) {
          ctx.fillStyle = MINIMAP.colors[d.kind];
          ctx.fillText(STAGE_MARKS[d.kind], x, y);
        } else {
          // Fine radial vector tail toward centre for moving/hostile targets (ref-10.png).
          if (d.kind === 'enemy' || d.kind === 'elite') {
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - rx * 0.18, y - ry * 0.18);
            ctx.stroke();
          }
          drawShape(ctx, d.kind, x, y);
        }
      }

      // Player pinpoint + fine heading vector.
      const ang = s.me.angle;
      const fx = Math.cos(ang);
      const fz = Math.sin(ang);
      const vx = fx * cos - fz * sin;
      const vy = fx * sin + fz * cos;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(half, half);
      ctx.lineTo(half + vx * 11, half + vy * 11);
      ctx.stroke();
      ctx.fillStyle = MINIMAP.me;
      ctx.beginPath();
      ctx.arc(half, half, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Razor-thin 1px white outer radar ring + 60-tick radial telemetry dial (ref-10.png + ref-78.jpg).
      ctx.strokeStyle = 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(half, half, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 60 radial telemetry micro-ticks around the compass perimeter (ref-78.jpg).
      for (let t = 0; t < 60; t++) {
        const theta = (t / 60) * Math.PI * 2;
        const major = t % 15 === 0;
        const mid = t % 5 === 0;
        const r0 = radius + 2;
        const r1 = radius + (major ? 6 : mid ? 4.5 : 3);
        ctx.strokeStyle = major ? '#ff2442' : mid ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = major ? 1.25 : 0.75;
        ctx.beginPath();
        ctx.moveTo(half + Math.cos(theta) * r0, half + Math.sin(theta) * r0);
        ctx.lineTo(half + Math.cos(theta) * r1, half + Math.sin(theta) * r1);
        ctx.stroke();
      }
      // Glowing dual-tone heading arc (ref-78.jpg + ref-79.jpg).
      const headAng = Math.atan2(vy, vx);
      ctx.strokeStyle = '#ff2442';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(half, half, radius + 1.2, headAng - 0.35, headAng + 0.35);
      ctx.stroke();

      ctx.font = '8px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cardinals: [string, number, number, number, number][] = [
        ['N', half, half - radius - 8, 0, -1],
        ['S', half, half + radius + 8, 0, 1],
        ['W', half - radius - 8, half, -1, 0],
        ['E', half + radius + 8, half, 1, 0],
      ];
      for (const [lbl, tx, ty, nx, ny] of cardinals) {
        ctx.fillText(lbl, tx, ty);
        ctx.beginPath();
        ctx.moveTo(half + nx * (radius - 2), half + ny * (radius - 2));
        ctx.lineTo(half + nx * (radius + 2), half + ny * (radius + 2));
        ctx.stroke();
      }
    },
  };
}
