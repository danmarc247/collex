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
  const fonts = Promise.allSettled([
    ...(['hit', 'crit', 'boss', 'event'] as const).map((style) => document.fonts.load(ownFont(style))),
    // Entering a Zone directly skips the title, so the first streak could fetch a face during combat.
    document.fonts.load('600 90px "Bodoni Moda"', '0123456789'),
  ]).then(() => true);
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

interface GlyphStamp {
  readonly advance: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly stroke: Uint8Array;
  readonly fill: Uint8Array;
}

export interface NumericGlyphBank {
  readonly num: ReadonlyMap<string, GlyphStamp>;
  readonly crit: ReadonlyMap<string, GlyphStamp>;
}

const STAMP_ORIGIN_X = 64;
const STAMP_ORIGIN_Y = CANVAS_H * 0.5 + 2;

function extractAlphaMask(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
): Uint8Array {
  const data = ctx.getImageData(left, top, width, height).data;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] as number;
  return mask;
}

function bakeGlyphStamp(
  ctx: CanvasRenderingContext2D,
  token: string,
  font: string,
  lineWidth: number,
): GlyphStamp {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineJoin = 'round';
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = lineWidth;

  const metrics = ctx.measureText(token);
  const pad = Math.ceil(lineWidth * 0.5) + 3;
  const x0 = Math.max(0, Math.floor(STAMP_ORIGIN_X - (metrics.actualBoundingBoxLeft || 0) - pad));
  const x1 = Math.min(
    CANVAS_W,
    Math.ceil(STAMP_ORIGIN_X + Math.max(metrics.width, metrics.actualBoundingBoxRight || 0) + pad),
  );
  const y0 = Math.max(0, Math.floor(STAMP_ORIGIN_Y - (metrics.actualBoundingBoxAscent || 44) - pad));
  const y1 = Math.min(CANVAS_H, Math.ceil(STAMP_ORIGIN_Y + (metrics.actualBoundingBoxDescent || 20) + pad));
  const width = Math.max(1, x1 - x0);
  const height = Math.max(1, y1 - y0);

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.strokeStyle = '#000000';
  ctx.strokeText(token, STAMP_ORIGIN_X, STAMP_ORIGIN_Y);
  const stroke = extractAlphaMask(ctx, x0, y0, width, height);

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(token, STAMP_ORIGIN_X, STAMP_ORIGIN_Y);
  const fill = extractAlphaMask(ctx, x0, y0, width, height);

  return {
    advance: metrics.width,
    left: x0 - STAMP_ORIGIN_X,
    top: y0,
    width,
    height,
    stroke,
    fill,
  };
}

/** Pre-rasterizes digit/sign/CRIT glyph alpha stamps once at load for zero-getImageData combat numbers. */
export function buildNumericGlyphBank(ctx: CanvasRenderingContext2D): NumericGlyphBank {
  const num = new Map<string, GlyphStamp>();
  for (const ch of '-0123456789') num.set(ch, bakeGlyphStamp(ctx, ch, NUMBER_FONT, 8));
  num.set('Δ ', bakeGlyphStamp(ctx, 'Δ ', NUMBER_FONT, 8));
  const crit = new Map<string, GlyphStamp>();
  for (const token of ['Δ ', 'CRIT ', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '!']) {
    crit.set(token, bakeGlyphStamp(ctx, token, FONT.crit, 10));
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  return { num, crit };
}

function compositeMask(
  rgba: Uint8Array,
  mask: Uint8Array,
  dstX: number,
  dstY: number,
  w: number,
  h: number,
  sr: number,
  sg: number,
  sb: number,
): void {
  const xStart = dstX < 0 ? -dstX : 0;
  const xEnd = dstX + w > CANVAS_W ? CANVAS_W - dstX : w;
  const yStart = dstY < 0 ? -dstY : 0;
  const yEnd = dstY + h > CANVAS_H ? CANVAS_H - dstY : h;
  if (xStart >= xEnd || yStart >= yEnd) return;
  for (let row = yStart; row < yEnd; row++) {
    const sRow = row * w;
    const dRow = (dstY + row) * CANVAS_W + dstX;
    for (let col = xStart; col < xEnd; col++) {
      const sa = mask[sRow + col] as number;
      if (sa === 0) continue;
      const di = (dRow + col) * 4;
      if (sa === 255) {
        rgba[di] = sr;
        rgba[di + 1] = sg;
        rgba[di + 2] = sb;
        rgba[di + 3] = 255;
        continue;
      }
      const da = rgba[di + 3] as number;
      if (da === 0) {
        rgba[di] = sr;
        rgba[di + 1] = sg;
        rgba[di + 2] = sb;
        rgba[di + 3] = sa;
        continue;
      }
      const invSa = 255 - sa;
      const daTerm = da * invSa;
      const outA255 = sa * 255 + daTerm;
      const half = outA255 >> 1;
      rgba[di] = ((sr * sa * 255 + (rgba[di] as number) * daTerm + half) / outA255) | 0;
      rgba[di + 1] = ((sg * sa * 255 + (rgba[di + 1] as number) * daTerm + half) / outA255) | 0;
      rgba[di + 2] = ((sb * sa * 255 + (rgba[di + 2] as number) * daTerm + half) / outA255) | 0;
      rgba[di + 3] = ((outA255 + 127) / 255) | 0;
    }
  }
}

function fillCritPill(rgba: Uint8Array, totalW: number): void {
  const boxW = Math.min(CANVAS_W - 12, Math.max(110, totalW + 32));
  const boxH = 74;
  const x0 = Math.max(0, Math.round((CANVAS_W - boxW) * 0.5));
  const y0 = Math.max(0, Math.round((CANVAS_H - boxH) * 0.5));
  const x1 = Math.min(CANVAS_W, Math.round(x0 + boxW));
  const y1 = Math.min(CANVAS_H, Math.round(y0 + boxH));
  const borderR = 0xff;
  const borderG = 0x24;
  const borderB = 0x42;
  const pillA = Math.round(0.78 * 255);
  for (let y = y0; y < y1; y++) {
    const rowOff = y * CANVAS_W;
    const isHBorder = y < y0 + 4 || y >= y1 - 4;
    for (let x = x0; x < x1; x++) {
      const di = (rowOff + x) * 4;
      if (isHBorder || x < x0 + 8 || x >= x1 - 4) {
        rgba[di] = borderR;
        rgba[di + 1] = borderG;
        rgba[di + 2] = borderB;
        rgba[di + 3] = 255;
      } else {
        rgba[di] = 0;
        rgba[di + 1] = 0;
        rgba[di + 2] = 0;
        rgba[di + 3] = pillA;
      }
    }
  }
}

const NUMERIC_FILL_RGB: Record<'hit' | 'hurt' | 'crit', readonly [number, number, number]> = {
  hit: [0xf5, 0xf5, 0xf7],
  hurt: [0xff, 0x24, 0x42],
  crit: [0xff, 0xb3, 0x47],
};

const RE_HIT = /^(?:Δ )?\d{1,7}$/;
const RE_HURT = /^(?:Δ )?-\d{1,7}$/;
const RE_CRIT = /^(?:Δ )?CRIT \d{1,7}!$/;
const _stampScratch: GlyphStamp[] = [];

/**
 * Composites pure numeric hit/hurt/crit labels directly into `rgba` from pre-baked glyph stamps
 * without touching Canvas2D or calling `getImageData`. Returns `false` if the label requires Canvas2D.
 */
export function rasterNumericLabel(
  rgba: Uint8Array,
  bank: NumericGlyphBank,
  text: string,
  style: WorldTextStyle,
  accentHex?: string,
): boolean {
  if (accentHex !== undefined) return false;
  let table: ReadonlyMap<string, GlyphStamp>;
  _stampScratch.length = 0;
  const hasDelta = text.startsWith('Δ ');
  const startIdx = hasDelta ? 2 : 0;
  if (style === 'hit') {
    if (!RE_HIT.test(text)) return false;
    table = bank.num;
    if (hasDelta) {
      const p = table.get('Δ ');
      if (!p) return false;
      _stampScratch.push(p);
    }
    for (let i = startIdx; i < text.length; i++) {
      const s = table.get(text[i] as string);
      if (!s) return false;
      _stampScratch.push(s);
    }
  } else if (style === 'hurt') {
    if (!RE_HURT.test(text)) return false;
    table = bank.num;
    if (hasDelta) {
      const p = table.get('Δ ');
      if (!p) return false;
      _stampScratch.push(p);
    }
    for (let i = startIdx; i < text.length; i++) {
      const s = table.get(text[i] as string);
      if (!s) return false;
      _stampScratch.push(s);
    }
  } else if (style === 'crit') {
    if (!RE_CRIT.test(text)) return false;
    table = bank.crit;
    if (hasDelta) {
      const p = table.get('Δ ');
      if (!p) return false;
      _stampScratch.push(p);
    }
    const prefix = table.get('CRIT ');
    if (!prefix) return false;
    _stampScratch.push(prefix);
    for (let i = startIdx + 5; i < text.length; i++) {
      const s = table.get(text[i] as string);
      if (!s) return false;
      _stampScratch.push(s);
    }
  } else {
    return false;
  }

  let totalW = 0;
  for (let i = 0; i < _stampScratch.length; i++) totalW += (_stampScratch[i] as GlyphStamp).advance;
  if (totalW <= 0 || totalW > CANVAS_W - 24) return false;

  const target = new Uint32Array(rgba.buffer, rgba.byteOffset, CANVAS_W * CANVAS_H);
  target.fill(0);

  if (style === 'crit') fillCritPill(rgba, totalW);

  const startX = CANVAS_W * 0.5 - totalW * 0.5;
  // Pass 1: all glyph strokes first (matching Canvas2D strokeText followed by fillText).
  let cursor = startX;
  for (let i = 0; i < _stampScratch.length; i++) {
    const s = _stampScratch[i] as GlyphStamp;
    compositeMask(rgba, s.stroke, Math.round(cursor) + s.left, s.top, s.width, s.height, 0, 0, 0);
    cursor += s.advance;
  }
  // Pass 2: all glyph fills on top.
  const [fr, fg, fb] = NUMERIC_FILL_RGB[style];
  cursor = startX;
  for (let i = 0; i < _stampScratch.length; i++) {
    const s = _stampScratch[i] as GlyphStamp;
    compositeMask(rgba, s.fill, Math.round(cursor) + s.left, s.top, s.width, s.height, fr, fg, fb);
    cursor += s.advance;
  }
  return true;
}
