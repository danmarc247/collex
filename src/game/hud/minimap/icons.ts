/**
 * Minimap icon shapes. Every kind has its own outline so no marker depends on colour alone
 * (ui-input-accessibility skill). Hairline strokes, small fills; drawn in CSS px around (x, y).
 */
import type { MinimapDot } from '../state';
import { STAGE_MARKS } from '../strings';
import type { MapTokens } from './tokens';

export type IconKind =
  'enemy' | 'elite' | 'boss' | 'drop' | 'crate' | 'station' | 'npc' | 'exit' | 'anchor' | 'waypoint';

export type ProviderShape = 'dot' | 'diamond' | 'star' | 'pin' | 'ring' | 'chevron' | 'cross';

export const ICON_KINDS: readonly IconKind[] = [
  'enemy',
  'elite',
  'boss',
  'drop',
  'crate',
  'station',
  'npc',
  'exit',
  'anchor',
  'waypoint',
];

const ICON_KIND_SET: ReadonlySet<string> = new Set(ICON_KINDS);

/** Palette: white for neutral, crimson for hostile, cyan for exit and waypoint (ref-10, ref-78). */
export const ICON_COLOR: Record<IconKind, string> = {
  enemy: '#ff2442',
  elite: '#ff2442',
  boss: '#ff2442',
  drop: '#ffffff',
  crate: 'rgba(255,255,255,0.78)',
  station: '#ffffff',
  npc: '#ffffff',
  exit: '#18e0d0',
  anchor: 'rgba(255,255,255,0.7)',
  waypoint: '#18e0d0',
};

/** Legend labels (English UI strings for the overlay legend). */
export const ICON_LABEL: Record<IconKind, string> = {
  enemy: 'Hostile',
  elite: 'Elite',
  boss: 'Boss',
  drop: 'Drop',
  crate: 'Crate',
  station: 'Station',
  npc: 'NPC',
  exit: 'Exit',
  anchor: 'Anchor room',
  waypoint: 'Waypoint',
};

/** Stations that are people rather than machines. */
export const NPC_STATIONS: ReadonlySet<string> = new Set(['merchant', 'gaffer', 'supervisor']);

/** Resolves icon colour from skinnable CSS `--map-*` tokens when supplied, else default palette. */
export function iconColorFor(kind: IconKind, tokens?: MapTokens): string {
  if (!tokens) return ICON_COLOR[kind];
  if (kind === 'enemy' || kind === 'elite' || kind === 'boss') return tokens.danger;
  if (kind === 'exit' || kind === 'waypoint') return tokens.waypoint;
  if (kind === 'drop' || kind === 'station' || kind === 'npc') return tokens.neutral;
  return ICON_COLOR[kind];
}

/** Draws one icon centred on (x, y). `k` scales the shape (1 = radar size). */
export function drawIcon(
  ctx: CanvasRenderingContext2D,
  kind: IconKind,
  x: number,
  y: number,
  k = 1,
  colorOverride?: string,
): void {
  const c = colorOverride ?? ICON_COLOR[kind];
  ctx.fillStyle = c;
  ctx.strokeStyle = c;
  ctx.lineWidth = 1;
  ctx.beginPath();
  switch (kind) {
    case 'enemy':
      ctx.moveTo(x, y - 3.2 * k);
      ctx.lineTo(x + 2.9 * k, y + 2.4 * k);
      ctx.lineTo(x - 2.9 * k, y + 2.4 * k);
      ctx.closePath();
      ctx.fill();
      break;
    case 'elite':
      ctx.moveTo(x, y - 4.6 * k);
      ctx.lineTo(x + 4.6 * k, y);
      ctx.lineTo(x, y + 4.6 * k);
      ctx.lineTo(x - 4.6 * k, y);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 1.3 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'boss': {
      ctx.arc(x, y, 4.2 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      const a = 4.2 * k;
      const b = 7.2 * k;
      ctx.moveTo(x, y - a);
      ctx.lineTo(x, y - b);
      ctx.moveTo(x, y + a);
      ctx.lineTo(x, y + b);
      ctx.moveTo(x - a, y);
      ctx.lineTo(x - b, y);
      ctx.moveTo(x + a, y);
      ctx.lineTo(x + b, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 1.4 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'drop':
      ctx.arc(x, y, 1.8 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'crate': {
      const s = 2.8 * k;
      ctx.rect(x - s, y - s, 2 * s, 2 * s);
      ctx.moveTo(x - s, y - s);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s);
      ctx.lineTo(x - s, y + s);
      ctx.stroke();
      break;
    }
    case 'station':
      ctx.arc(x, y, 3.6 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 1 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'npc':
      ctx.arc(x, y, 4.6 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 2.4 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'exit': {
      const s = 4.4 * k;
      ctx.rect(x - s, y - s, 2 * s, 2 * s);
      ctx.moveTo(x, y + 2.4 * k);
      ctx.lineTo(x, y - 2.4 * k);
      ctx.moveTo(x - 2 * k, y - 0.4 * k);
      ctx.lineTo(x, y - 2.4 * k);
      ctx.lineTo(x + 2 * k, y - 0.4 * k);
      ctx.stroke();
      break;
    }
    case 'anchor': {
      const a = 1.8 * k;
      const b = 5.6 * k;
      ctx.moveTo(x - b, y);
      ctx.lineTo(x - a, y);
      ctx.moveTo(x + a, y);
      ctx.lineTo(x + b, y);
      ctx.moveTo(x, y - b);
      ctx.lineTo(x, y - a);
      ctx.moveTo(x, y + a);
      ctx.lineTo(x, y + b);
      ctx.stroke();
      break;
    }
    case 'waypoint': {
      const s = 5 * k;
      const l = 2.4 * k;
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        ctx.moveTo(x + sx * s, y + sy * (s - l));
        ctx.lineTo(x + sx * s, y + sy * s);
        ctx.lineTo(x + sx * (s - l), y + sy * s);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 1.2 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

/** Icon kind for a store dot (stations split into NPCs and machines). */
export function dotIcon(d: MinimapDot): IconKind {
  if (d.kind === 'station' && d.station && NPC_STATIONS.has(d.station)) return 'npc';
  return d.kind;
}

export function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, tokens: MapTokens): void {
  ctx.save();
  ctx.fillStyle = tokens.waypoint;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('!', x, y - 7);
  ctx.restore();
}

/** Interface-decay text mark for the five store dot kinds (interface-decay spec). */
export function drawMark(
  ctx: CanvasRenderingContext2D,
  d: MinimapDot,
  x: number,
  y: number,
  tokens?: MapTokens,
): void {
  ctx.fillStyle = iconColorFor(d.kind, tokens);
  ctx.fillText(STAGE_MARKS[d.kind], x, y);
}

/** Draws either a built-in `IconKind` or a generic provider marker shape centred on (x, y). */
export function drawMarkerShape(
  ctx: CanvasRenderingContext2D,
  shape: ProviderShape | IconKind,
  x: number,
  y: number,
  k = 1,
  color = '#18e0d0',
): void {
  if (ICON_KIND_SET.has(shape)) {
    drawIcon(ctx, shape as IconKind, x, y, k, color);
    return;
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  switch (shape) {
    case 'dot':
      ctx.arc(x, y, 2.4 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'diamond':
      ctx.moveTo(x, y - 4.2 * k);
      ctx.lineTo(x + 4.2 * k, y);
      ctx.lineTo(x, y + 4.2 * k);
      ctx.lineTo(x - 4.2 * k, y);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 1.3 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'star': {
      const outer = 4.6 * k;
      const inner = 2.0 * k;
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'pin':
      ctx.arc(x, y - 2.2 * k, 2.6 * k, Math.PI, 0, false);
      ctx.lineTo(x, y + 4.4 * k);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 2.2 * k, 1.1 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'ring':
      ctx.arc(x, y, 4.0 * k, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'chevron':
      ctx.moveTo(x - 3.6 * k, y + 2.2 * k);
      ctx.lineTo(x, y - 3.2 * k);
      ctx.lineTo(x + 3.6 * k, y + 2.2 * k);
      ctx.stroke();
      break;
    case 'cross': {
      const s = 3.6 * k;
      ctx.moveTo(x - s, y);
      ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s);
      ctx.lineTo(x, y + s);
      ctx.stroke();
      break;
    }
  }
}
