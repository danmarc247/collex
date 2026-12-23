export type WorldTextStyle = 'hit' | 'crit' | 'hurt' | 'event' | 'boss' | 'loot' | 'ailment';

export const CANVAS_W = 512;
export const CANVAS_H = 128;

export const isBannerStyle = (style: WorldTextStyle) =>
  style === 'event' || style === 'boss' || style === 'loot';

const NUMBER_FONT = '800 50px "Inter", "Noto Sans", sans-serif';
const BANNER_FONT = '700 38px "IBM Plex Mono", "Inter", sans-serif';
const FONT: Record<WorldTextStyle, string> = {
  hit: NUMBER_FONT,
  hurt: NUMBER_FONT,
  crit: '800 62px "Inter", "Noto Sans", sans-serif',
  boss: '700 44px "IBM Plex Mono", "Inter", sans-serif',
  event: BANNER_FONT,
  loot: BANNER_FONT,
  ailment: BANNER_FONT,
};

/** Resolve font faces during loading. Always paint live text with the current font at spawn. */
export function prepareLabelFonts(ctx: CanvasRenderingContext2D): void {
  for (const font of [FONT.hit, FONT.crit, FONT.boss, FONT.event]) {
    ctx.font = font;
    ctx.measureText('0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ!-');
  }
}

const STYLE_COLOR: Record<WorldTextStyle, { fg: string; stroke: string; pill?: string; border?: string }> = {
  hit: { fg: '#F5F5F7', stroke: '#000000' },
  crit: { fg: '#FFB347', stroke: '#000000', pill: 'rgba(0,0,0,0.78)', border: '#FF2442' },
  hurt: { fg: '#FF2442', stroke: '#000000' },
  event: { fg: '#F5F5F7', stroke: '#000000', pill: 'rgba(0,0,0,0.88)', border: '#18E0D0' },
  boss: { fg: '#FFFFFF', stroke: '#000000', pill: 'rgba(0,0,0,0.92)', border: '#FF2442' },
  loot: { fg: '#FFFFFF', stroke: '#000000', pill: 'rgba(0,0,0,0.88)', border: '#FF8A1F' },
  ailment: { fg: '#F5F5F7', stroke: '#000000' },
};

export function rasterLabel(
  rgba: Uint8Array,
  ctx: CanvasRenderingContext2D,
  text: string,
  style: WorldTextStyle,
  accentHex?: string,
): void {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const spec = STYLE_COLOR[style];
  const fg = accentHex && (style === 'loot' || style === 'ailment') ? accentHex : spec.fg;
  const border = accentHex ?? spec.border;

  const isBanner = isBannerStyle(style);
  ctx.font = FONT[style];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(text);
  const padX = isBanner ? 28 : 16;
  const boxW = Math.min(CANVAS_W - 12, Math.max(110, metrics.width + padX * 2));
  const boxH = isBanner ? 64 : 74;

  if (spec.pill) {
    const x = (CANVAS_W - boxW) * 0.5;
    const y = (CANVAS_H - boxH) * 0.5;
    ctx.fillStyle = spec.pill;
    ctx.fillRect(x, y, boxW, boxH);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = style === 'boss' || style === 'crit' ? 4 : 3;
      ctx.strokeRect(x + 1.5, y + 1.5, boxW - 3, boxH - 3);
      // Left telemetry accent bar
      ctx.fillStyle = border;
      ctx.fillRect(x, y, 8, boxH);
    }
  }

  ctx.lineJoin = 'round';
  ctx.lineWidth = style === 'crit' ? 10 : 8;
  ctx.strokeStyle = spec.stroke;
  ctx.strokeText(text, CANVAS_W * 0.5, CANVAS_H * 0.5 + 2, CANVAS_W - 24);

  ctx.fillStyle = fg;
  ctx.fillText(text, CANVAS_W * 0.5, CANVAS_H * 0.5 + 2, CANVAS_W - 24);

  // Canvas reports ink bounds from the alignment point. Include rounded strokes, the
  // backing plate and two pixels of antialiasing. A maxWidth fit can only shrink ink.
  const pad = ctx.lineWidth / 2 + 2;
  const halfW = Math.ceil(
    Math.max(
      metrics.actualBoundingBoxLeft + pad,
      metrics.actualBoundingBoxRight + pad,
      spec.pill ? boxW / 2 + 4 : 0,
    ),
  );
  const halfH = Math.ceil(
    Math.max(
      metrics.actualBoundingBoxAscent + pad,
      metrics.actualBoundingBoxDescent + pad,
      spec.pill ? boxH / 2 + 4 : 0,
    ) + 2,
  );
  if (!Number.isFinite(halfW + halfH) || halfW <= 0 || halfH <= 0) {
    rgba.set(ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data);
    return;
  }
  const left = Math.max(0, CANVAS_W / 2 - halfW);
  const top = Math.max(0, CANVAS_H / 2 - halfH);
  const width = CANVAS_W - 2 * left;
  const height = CANVAS_H - 2 * top;
  const image = ctx.getImageData(left, top, width, height).data;
  // Copy whole pixels without creating a temporary view per scanline. Clear the
  // recycled slice only after a successful read so no previous glyph survives.
  const source = new Uint32Array(image.buffer, image.byteOffset, width * height);
  const target = new Uint32Array(rgba.buffer, rgba.byteOffset, CANVAS_W * CANVAS_H);
  target.fill(0);
  for (let row = 0; row < height; row++) {
    const dest = (top + row) * CANVAS_W + left;
    const start = row * width;
    for (let i = 0; i < width; i++) target[dest + i] = source[start + i] as number;
  }
}
