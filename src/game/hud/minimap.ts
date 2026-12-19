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
  size: 160,
  /** Pixels per metre. */
  scale: 4,
  rotationSign: 1,
  floor: '#3a4048',
  wall: '#7d8791',
  void: '#07090c',
  me: '#ffb347',
  colors: { enemy: '#ff2e88', elite: '#d1123f', drop: '#ffb347', station: '#18e0d0', exit: '#ffffff' },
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

  const CACHE_PPM = 4;

  function rebuild(s: HudState): void {
    const { w, h: ht, tiles } = s.map;
    if (w <= 0 || ht <= 0) {
      cache = null;
      return;
    }
    const { worldW, worldH } = hexWorldBounds(w, ht);
    const c = document.createElement('canvas');
    c.width = Math.max(4, Math.ceil(worldW * CACHE_PPM));
    c.height = Math.max(4, Math.ceil(worldH * CACHE_PPM));
    const cx = c.getContext('2d');
    if (!cx) return;
    cx.fillStyle = MINIMAP.void;
    cx.fillRect(0, 0, c.width, c.height);
    const pt = { x: 0, z: 0 };
    const fillHex = (col: number, row: number, color: string) => {
      hexToWorld(col, row, pt);
      cx.fillStyle = color;
      cx.beginPath();
      for (let k = 0; k < 6; k++) {
        const px = (pt.x + (HEX_CORNER_X[k] as number)) * CACHE_PPM;
        const py = (pt.z + (HEX_CORNER_Z[k] as number)) * CACHE_PPM;
        if (k === 0) cx.moveTo(px, py);
        else cx.lineTo(px, py);
      }
      cx.closePath();
      cx.fill();
    };
    for (let row = 0; row < ht; row++) {
      for (let col = 0; col < w; col++) {
        const t = tiles[row * w + col] ?? 0;
        if (t === 1) fillHex(col, row, MINIMAP.floor);
        else if (t === 2) fillHex(col, row, MINIMAP.wall);
      }
    }
    cache = c;
  }

  return {
    el,
    update(s) {
      if (!ctx) return;
      const key = `${s.map.w}x${s.map.h}`;
      if (s.map.rev !== cacheRev || key !== cacheKey) {
        cacheRev = s.map.rev;
        cacheKey = key;
        rebuild(s);
      }
      const sc = MINIMAP.scale;
      const a = s.azimuth * MINIMAP.rotationSign;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = MINIMAP.void;
      ctx.fillRect(0, 0, size, size);
      const half = size / 2;
      if (cache) {
        ctx.imageSmoothingEnabled = true;
        // world (x, z) -> canvas: translate(half) * R(a) * scale * (p - me), cache is CACHE_PPM px/m.
        const k = sc / CACHE_PPM;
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
      const marks = labelsFor(s.decay).dots === 'marks';
      if (marks) {
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
      }
      for (const d of s.dots) {
        const dx = d.x - s.me.x;
        const dz = d.z - s.me.z;
        const x = half + (dx * cos - dz * sin) * sc;
        const y = half + (dx * sin + dz * cos) * sc;
        if (x < -8 || y < -8 || x > size + 8 || y > size + 8) continue;
        if (marks) {
          ctx.fillStyle = MINIMAP.colors[d.kind];
          ctx.fillText(STAGE_MARKS[d.kind], x, y);
        } else drawShape(ctx, d.kind, x, y);
      }
      // Player arrow. angle 0 faces +x in world space, rotated with the map.
      const ang = s.me.angle;
      const fx = Math.cos(ang);
      const fz = Math.sin(ang);
      const px = half + (fx * cos - fz * sin) * 6;
      const py = half + (fx * sin + fz * cos) * 6;
      const heading = Math.atan2(py - half, px - half);
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(heading);
      ctx.fillStyle = MINIMAP.me;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
  };
}
