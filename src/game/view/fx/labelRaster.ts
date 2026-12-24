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

const STYLE_COLOR: Record<WorldTextStyle, { fg: string; stroke: string; pill?: string; border?: string }> = {
  hit: { fg: '#F5F5F7', stroke: '#000000' },
  crit: { fg: '#FFB347', stroke: '#000000', pill: 'rgba(0,0,0,0.78)', border: '#FF2442' },
  hurt: { fg: '#FF2442', stroke: '#000000' },
  event: { fg: '#F5F5F7', stroke: '#000000', pill: 'rgba(0,0,0,0.88)', border: '#18E0D0' },
  boss: { fg: '#FFFFFF', stroke: '#000000', pill: 'rgba(0,0,0,0.92)', border: '#FF2442' },
  loot: { fg: '#FFFFFF', stroke: '#000000', pill: 'rgba(0,0,0,0.88)', border: '#FF8A1F' },
  ailment: { fg: '#F5F5F7', stroke: '#000000' },
};

/** Glyphs of the labels a fight shows, in lines short enough never to be scaled down to the canvas. */
const FIGHT_GLYPHS: readonly (readonly [WorldTextStyle, readonly string[]])[] = [
  ['hit', ['0123456789']],
  ['hurt', ['-0123456789']],
  ['crit', ['CRIT 0123', 'CRIT 4567', 'CRIT 89!']],
  ['event', ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ']],
];

/** Labels are cosmetic: a font request that hangs must not hold the loading screen. */
const FONT_WAIT_MS = 1500;

/** The first family alone: naming the fallbacks too would download files these glyphs never use. */
const ownFont = (style: WorldTextStyle) => FONT[style].slice(0, FONT[style].indexOf(','));

async function labelFontsSettled(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fonts = Promise.allSettled(
    (['hit', 'crit', 'boss', 'event'] as const).map((style) => document.fonts.load(ownFont(style))),
  ).then(() => true);
  const limit = new Promise<boolean>((resolve) => {
    timer = setTimeout(resolve, FONT_WAIT_MS, false);
  });
  const settled = await Promise.race([fonts, limit]);
  clearTimeout(timer);
  return settled;
}

/**
 * Fill the browser's glyph cache during loading. It keeps one mask per glyph, size, stroke and quarter
 * pixel, and building one in a fight costs more than the rest of the label. Labels are still painted live.
 * Without the real fonts this would only cache glyphs of their fallback, so a late font skips it
 * and the result is false.
 */
export async function prepareLabelFonts(ctx: CanvasRenderingContext2D): Promise<boolean> {
  if (!(await labelFontsSettled())) return false;
  ctx.font = FONT.boss;
  ctx.measureText('0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ!-');
  for (const [style, lines] of FIGHT_GLYPHS)
    for (const text of lines)
      for (let quarter = 0; quarter < 4; quarter++) {
        ctx.setTransform(1, 0, 0, 1, quarter / 4, 0);
        paintLabel(ctx, text, style);
        // The canvas only records until it is read.
        ctx.getImageData(0, 0, 1, 1);
      }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  return true;
}

/** Paints the label and returns the half extents of its ink around the canvas centre. */
function paintLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: WorldTextStyle,
  accentHex?: string,
): { halfW: number; halfH: number } {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const spec = STYLE_COLOR[style];
  const fg = accentHex && (style === 'loot' || style === 'ailment') ? accentHex : spec.fg;
  const border = accentHex ?? spec.border;

  const isBanner = isBannerStyle(style);
  // Before the plate's border as well, so a label never depends on the one painted before it.
  ctx.lineJoin = 'round';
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
  return { halfW, halfH };
}

export function rasterLabel(
  rgba: Uint8Array,
  ctx: CanvasRenderingContext2D,
  text: string,
  style: WorldTextStyle,
  accentHex?: string,
): void {
  const { halfW, halfH } = paintLabel(ctx, text, style, accentHex);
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
