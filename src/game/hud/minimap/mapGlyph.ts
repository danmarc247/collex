import { mapGlyphs } from '../glyphs';

type Mark = keyof typeof mapGlyphs;
// Map art is composed entirely of straight, absolute strokes. Decode them once so
// the radar can draw directly into the current canvas without allocating a path per dot.
interface Stroke {
  command: string;
  x: number;
  y: number;
}
const paths: Partial<Record<Mark, Stroke[]>> = {};
function decode(mark: Mark): Stroke[] {
  const d = mapGlyphs[mark].d;
  const tokens = [...d.matchAll(/([ML])([\d.]+) ([\d.]+)|Z/g)];
  if (tokens.map((t) => t[0]).join('') !== d) throw new Error(`Unsupported map stroke: ${mark}`);
  return tokens.map(([, command, x, y]) => ({
    command: command ?? 'Z',
    x: Number(x) - 12,
    y: Number(y) - 12,
  }));
}

/** The same absolute coordinates as the SVG key. Compile each marker once. */
export function drawMapGlyph(
  ctx: CanvasRenderingContext2D,
  mark: Mark,
  x: number,
  y: number,
  size: number,
  color: string,
  angle = 0,
): void {
  paths[mark] ??= decode(mark);
  const path = paths[mark];
  const scale = size / 24;
  const cos = angle ? Math.cos(angle) * scale : scale;
  const sin = angle ? Math.sin(angle) * scale : 0;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  if (mapGlyphs[mark].dashed) ctx.setLineDash([1.5, 2]);
  ctx.beginPath();
  for (const point of path) {
    if (point.command === 'Z') {
      ctx.closePath();
      continue;
    }
    const px = x + point.x * cos - point.y * sin,
      py = y + point.x * sin + point.y * cos;
    if (point.command === 'M') ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}
