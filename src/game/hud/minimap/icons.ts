/**
 * Minimap icon shapes. Every kind has its own outline so no marker depends on colour alone
 * (ui-input-accessibility skill). Hairline strokes, small fills; drawn in CSS px around (x, y).
 */
import type { MinimapDot } from '../state';
import { STAGE_MARKS } from '../strings';

export type IconKind =
  'enemy' | 'elite' | 'boss' | 'drop' | 'crate' | 'station' | 'npc' | 'exit' | 'anchor' | 'waypoint';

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

/** Draws one icon centred on (x, y). `k` scales the shape (1 = radar size). */
export function drawIcon(ctx: CanvasRenderingContext2D, kind: IconKind, x: number, y: number, k = 1): void {
  const c = ICON_COLOR[kind];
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

/** Interface-decay text mark for the five store dot kinds (interface-decay spec). */
export function drawMark(ctx: CanvasRenderingContext2D, d: MinimapDot, x: number, y: number): void {
  ctx.fillStyle = ICON_COLOR[d.kind];
  ctx.fillText(STAGE_MARKS[d.kind], x, y);
}
