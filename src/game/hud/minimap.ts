/**
 * Tactical Hex Minimap & Toggleable Full-Map Overlay (`M` key or click).
 *
 * Features:
 *  - Incremental Fog-of-War exploration discovery (15m reveal radius around K-04) painted
 *    incrementally onto a cached offscreen hex canvas (zero per-frame hex rebuilds).
 *  - Corner Radar Mode (176x176 circular 60-tick telemetry compass + FOV cone + directional
 *    exit pointer + crisp live hex coordinate readout).
 *  - Full-Map Overlay Mode (`M` key): large translucent centered tactical overlay showing
 *    the entire explored macro hex map while you keep moving & fighting right through it.
 */
import { HEX_CORNER_X, HEX_CORNER_Z, hexToWorld, hexWorldBounds, worldToHex } from '../../sim/hex';
import { h, setText } from './dom';
import type { Part } from './part';
import type { HudState, MinimapDot } from './state';
import { labelsFor, STAGE_MARKS } from './strings';

export const MINIMAP = {
  size: 176,
  fullSize: 480,
  /** Pixels per metre in corner radar mode. */
  scale: 3.4,
  /** Pixels per metre in expanded full-map overlay mode. */
  fullScale: 2.2,
  rotationSign: 1,
  revealRadius: 15,
  floor: '#242a34',
  wall: '#7e8a9c',
  void: '#000000',
  me: '#ffffff',
  colors: { enemy: '#ff2442', elite: '#ff8a1f', drop: '#ffffff', station: '#18e0d0', exit: '#18e0d0' },
} as const;

export interface MinimapPart extends Part {
  toggleExpanded(): void;
  isExpanded(): boolean;
}

function drawShape(ctx: CanvasRenderingContext2D, kind: MinimapDot['kind'], x: number, y: number): void {
  ctx.fillStyle = MINIMAP.colors[kind];
  ctx.strokeStyle = MINIMAP.colors[kind];
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  switch (kind) {
    case 'enemy':
      ctx.moveTo(x, y - 3.2);
      ctx.lineTo(x + 3.0, y + 2.6);
      ctx.lineTo(x - 3.0, y + 2.6);
      ctx.closePath();
      ctx.fill();
      break;
    case 'elite':
      ctx.moveTo(x, y - 4.8);
      ctx.lineTo(x + 4.8, y);
      ctx.lineTo(x, y + 4.8);
      ctx.lineTo(x - 4.8, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      break;
    case 'drop':
      ctx.arc(x, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'station':
      ctx.rect(x - 3.5, y - 3.5, 7, 7);
      ctx.stroke();
      break;
    case 'exit':
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 5.5, y);
      ctx.lineTo(x + 5.5, y);
      ctx.moveTo(x, y - 5.5);
      ctx.lineTo(x, y + 5.5);
      ctx.stroke();
      break;
  }
}

export function createMinimap(): MinimapPart {
  const canvas = h('canvas', {
    class: 'minimap-canvas',
    width: MINIMAP.size,
    height: MINIMAP.size,
    role: 'img',
    'aria-label': 'minimap',
    'data-testid': 'hud-minimap',
    title: 'Click or press [M] to toggle tactical map overlay',
  });
  const coordsEl = h('div', { class: 'minimap-coords mono', text: 'HEX 00,00 · [M]' });
  const el = h('div', { class: 'minimap' }, canvas, coordsEl);
  const ctx = canvas.getContext('2d');

  let expanded = false;
  let cacheRev = -1;
  let cacheKey = '';
  let cache: HTMLCanvasElement | null = null;
  let cacheCtx: CanvasRenderingContext2D | null = null;
  let explored: Uint8Array | null = null;
  let cachePpm = 3;
  let lastDrawMs = 0;
  let lastRevealCol = -999;
  let lastRevealRow = -999;

  function applyMode(): void {
    const dim = expanded ? MINIMAP.fullSize : MINIMAP.size;
    if (canvas.width !== dim || canvas.height !== dim) {
      canvas.width = dim;
      canvas.height = dim;
    }
    el.classList.toggle('is-expanded', expanded);
    lastDrawMs = 0;
  }

  canvas.addEventListener('click', () => {
    expanded = !expanded;
    applyMode();
  });

  function initCache(s: HudState): void {
    const { w, h: ht } = s.map;
    if (w <= 0 || ht <= 0) {
      cache = null;
      cacheCtx = null;
      explored = null;
      return;
    }
    cachePpm = Math.max(w, ht) > 96 ? 2 : 4;
    const { worldW, worldH } = hexWorldBounds(w, ht);
    const c = document.createElement('canvas');
    c.width = Math.max(4, Math.ceil(worldW * cachePpm));
    c.height = Math.max(4, Math.ceil(worldH * cachePpm));
    const cx = c.getContext('2d');
    if (!cx) return;
    cx.clearRect(0, 0, c.width, c.height);
    cache = c;
    cacheCtx = cx;
    explored = new Uint8Array(w * ht);
    lastRevealCol = -999;
    lastRevealRow = -999;

    // Small maps (Hub / Reference) start fully revealed; macro Zones use Fog-of-War discovery!
    if (Math.max(w, ht) <= 44) {
      revealAll(s);
    }
  }

  function paintCells(s: HudState, cells: number[]): void {
    if (!cacheCtx || cells.length === 0) return;
    const { w, tiles } = s.map;
    const pt = { x: 0, z: 0 };
    const traceHex = (col: number, row: number) => {
      hexToWorld(col, row, pt);
      for (let k = 0; k < 6; k++) {
        const px = (pt.x + (HEX_CORNER_X[k] as number)) * cachePpm;
        const py = (pt.z + (HEX_CORNER_Z[k] as number)) * cachePpm;
        if (k === 0) cacheCtx?.moveTo(px, py);
        else cacheCtx?.lineTo(px, py);
      }
      cacheCtx?.closePath();
    };
    // Batch newly discovered floor hexes, then wall hexes.
    cacheCtx.fillStyle = MINIMAP.floor;
    cacheCtx.beginPath();
    for (const idx of cells) {
      if ((tiles[idx] ?? 0) === 1) traceHex(idx % w, (idx / w) | 0);
    }
    cacheCtx.fill();

    cacheCtx.fillStyle = MINIMAP.wall;
    cacheCtx.beginPath();
    for (const idx of cells) {
      if ((tiles[idx] ?? 0) === 2) traceHex(idx % w, (idx / w) | 0);
    }
    cacheCtx.fill();
  }

  function revealAll(s: HudState): void {
    if (!explored) return;
    const { w, h: ht, tiles } = s.map;
    const newly: number[] = [];
    for (let i = 0; i < w * ht; i++) {
      if (tiles[i] === 1 || tiles[i] === 2) {
        explored[i] = 1;
        newly.push(i);
      }
    }
    paintCells(s, newly);
  }

  function revealAround(s: HudState): void {
    if (!explored || !cacheCtx) return;
    const { w, h: ht, tiles } = s.map;
    const hPos = worldToHex(s.me.x, s.me.z);
    if (hPos.col === lastRevealCol && hPos.row === lastRevealRow) return;
    lastRevealCol = hPos.col;
    lastRevealRow = hPos.row;
    const r = MINIMAP.revealRadius;
    const r2 = r * r;
    const minC = Math.max(0, hPos.col - r);
    const maxC = Math.min(w - 1, hPos.col + r);
    const minR = Math.max(0, hPos.row - r);
    const maxR = Math.min(ht - 1, hPos.row + r);
    const newly: number[] = [];
    for (let row = minR; row <= maxR; row++) {
      for (let col = minC; col <= maxC; col++) {
        const idx = row * w + col;
        if (explored[idx]) continue;
        const dc = col - hPos.col;
        const dr = row - hPos.row;
        if (dc * dc + dr * dr > r2) continue;
        explored[idx] = 1;
        if (tiles[idx] === 1 || tiles[idx] === 2) newly.push(idx);
      }
    }
    if (newly.length > 0) paintCells(s, newly);
  }

  return {
    el,
    isExpanded: () => expanded,
    toggleExpanded() {
      expanded = !expanded;
      applyMode();
    },
    update(s) {
      if (!ctx) return;
      const key = `${s.map.w}x${s.map.h}`;
      const changed = s.map.rev !== cacheRev || key !== cacheKey;
      if (changed) {
        cacheRev = s.map.rev;
        cacheKey = key;
        initCache(s);
      }
      revealAround(s);

      const now = performance.now();
      if (!changed && now - lastDrawMs < 45) return;
      lastDrawMs = now;

      const size = expanded ? MINIMAP.fullSize : MINIMAP.size;
      const sc = expanded ? MINIMAP.fullScale : MINIMAP.scale;
      const a = s.azimuth * MINIMAP.rotationSign;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const half = size / 2;
      const radius = half - (expanded ? 22 : 16);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size, size);

      ctx.save();
      ctx.beginPath();
      if (expanded) {
        ctx.rect(8, 8, size - 16, size - 16);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      } else {
        ctx.arc(half, half, radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
      }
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

      // Inner range rings & subtle tactical crosshair.
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(half, half, radius * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      // Player facing FOV sight cone.
      const ang = s.me.angle;
      const fx = Math.cos(ang);
      const fz = Math.sin(ang);
      const vx = fx * cos - fz * sin;
      const vy = fx * sin + fz * cos;
      const headAng = Math.atan2(vy, vx);
      ctx.fillStyle = 'rgba(24, 224, 208, 0.14)';
      ctx.beginPath();
      ctx.moveTo(half, half);
      ctx.arc(half, half, expanded ? 36 : 28, headAng - 0.45, headAng + 0.45);
      ctx.closePath();
      ctx.fill();

      const marks = labelsFor(s.decay).dots === 'marks';
      if (marks) {
        ctx.font = '8px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
      }

      let exitVec: { rx: number; ry: number } | null = null;
      const clipR = expanded ? half - 14 : radius - 2;
      for (const d of s.dots) {
        const dx = d.x - s.me.x;
        const dz = d.z - s.me.z;
        const rx = (dx * cos - dz * sin) * sc;
        const ry = (dx * sin + dz * cos) * sc;
        if (d.kind === 'exit') exitVec = { rx, ry };
        if (expanded ? Math.abs(rx) > clipR || Math.abs(ry) > clipR : rx * rx + ry * ry > clipR * clipR)
          continue;
        const x = half + rx;
        const y = half + ry;
        if (marks) {
          ctx.fillStyle = MINIMAP.colors[d.kind];
          ctx.fillText(STAGE_MARKS[d.kind], x, y);
        } else {
          drawShape(ctx, d.kind, x, y);
        }
      }

      // Player chevron & crisp center pinpoint.
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(half, half);
      ctx.lineTo(half + vx * 11, half + vy * 11);
      ctx.stroke();
      ctx.fillStyle = MINIMAP.me;
      ctx.beginPath();
      ctx.arc(half, half, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!expanded) {
        // Outer radar ring + 60-tick radial telemetry dial (ref-10 + ref-78).
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(half, half, radius, 0, Math.PI * 2);
        ctx.stroke();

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

        // Heading arc on perimeter.
        ctx.strokeStyle = '#ff2442';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(half, half, radius + 1.2, headAng - 0.32, headAng + 0.32);
        ctx.stroke();

        // Off-radar directional beacon pointing toward the Zone Exit portal!
        if (exitVec && exitVec.rx * exitVec.rx + exitVec.ry * exitVec.ry > (radius - 2) * (radius - 2)) {
          const ea = Math.atan2(exitVec.ry, exitVec.rx);
          const bx = half + Math.cos(ea) * (radius - 1);
          const by = half + Math.sin(ea) * (radius - 1);
          ctx.fillStyle = '#18e0d0';
          ctx.beginPath();
          ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.font = '8px "IBM Plex Mono", monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N', half, half - radius - 9);
        ctx.fillText('S', half, half + radius + 9);
        ctx.fillText('W', half - radius - 9, half);
        ctx.fillText('E', half + radius + 9, half);
      } else {
        // Chamfered full-map overlay border.
        ctx.strokeStyle = 'rgba(24, 224, 208, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(8.5, 8.5, size - 17, size - 17);
      }

      const hNow = worldToHex(s.me.x, s.me.z);
      setText(
        coordsEl,
        expanded
          ? `TACTICAL MAP // HEX ${hNow.col},${hNow.row} · [M] CLOSE`
          : `HEX ${hNow.col},${hNow.row} · [M]`,
      );
    },
  };
}
