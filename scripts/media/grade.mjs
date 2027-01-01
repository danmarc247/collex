/**
 * Turns a raw candidate into a picture of its Zone: levels, red part to the second hue, the rest to the first,
 * then the ink line, the hatching and the grain of the drawn world. Also grades the frames of a film the same way.
 *   node scripts/media/grade.mjs <raw.png> <place> <out.png|out.webp> [key=value of LOOK]...
 */
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ramps, toLab } from './colour.mjs';

export const SIZE = { width: 1536, height: 768 };
/** Reference width keeping hatch frequency physically constant across mural and film resolutions. */
const HATCH_REF_WIDTH = 1024;
/** Per picture values stand in pictures.data.mjs under `look`. */
export const LOOK = {
  lead: 'light',
  /** Share of the raw lightness that turns black, and the power on the rest: above 1 darkens. */
  black: 0.06,
  white: 0.985,
  gamma: 1.12,
  /** Lightest tone. Paper white on a panel this large would outshine a warning. */
  top: 0.93,
  line: 0.9,
  hatch: 0.16,
  grain: 0.045,
  /** Optional vertical fade at top/bottom edges for scrolling (`fall`) light walls. */
  wrapFade: 0,
};

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Box blur, twice, which is close enough to a Gauss here. */
function blur(src, w, h, r) {
  let from = src;
  for (let pass = 0; pass < 2; pass++) {
    const mid = new Float32Array(w * h);
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += from[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        mid[y * w + x] = sum / (2 * r + 1);
        sum += from[y * w + Math.min(w - 1, x + r + 1)] - from[y * w + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += mid[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / (2 * r + 1);
        sum += mid[Math.min(h - 1, y + r + 1) * w + x] - mid[Math.max(0, y - r) * w + x];
      }
    }
    from = out;
  }
  return from;
}

/** The same speck at the same place on every run and on every frame of a film. */
function speck(x, y) {
  let n = Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 0x100000000;
}

/** Levels of a raw picture: the lightness that becomes black and the one that becomes white. */
export function levelsOf(light, look) {
  const count = new Uint32Array(1024);
  for (const v of light) count[Math.min(1023, Math.floor(clamp(v) * 1024))]++;
  const at = (share) => {
    let sum = 0;
    for (let i = 0; i < 1024; i++) {
      sum += count[i];
      if (sum >= share * light.length) return i / 1024;
    }
    return 1;
  };
  return { from: Math.max(look.black, at(0.02)), to: Math.max(0.35, at(look.white)) };
}

/** `data`: raw RGB of `w` x `h`. `levels`: those of the first frame, so that a film never pumps. */
export function grade(data, w, h, place, own = {}, levels) {
  const look = { ...LOOK, ...own };
  const n = w * h;
  const light = new Float32Array(n);
  const red = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [L, a, b] = toLab(data[i * 3] / 255, data[i * 3 + 1] / 255, data[i * 3 + 2] / 255);
    light[i] = L;
    const hue = Math.atan2(b, a);
    red[i] = Math.hypot(a, b) > 0.07 && hue > -0.5 && hue < 1.15 ? 1 : 0;
  }
  // Single coloured pixels at an edge are not a part of the picture.
  const second = blur(red, w, h, 2).map((v) => smooth(0.42, 0.58, v));
  const { from, to } = levels ?? levelsOf(light, look);
  const tone = light.map((v) => clamp((v - from) / (to - from)) ** look.gamma);
  const fine = blur(tone, w, h, 1);
  const wide = blur(tone, w, h, 4);
  const [first, other] = ramps(place, look.lead);
  const out = Buffer.alloc(n * 3);
  const scale = w / HATCH_REF_WIDTH;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // The dark side of an edge gets the ink line.
      const ink = smooth(0.03, 0.16, wide[i] - fine[i]) * look.line;
      // Strokes in the shade, thicker where it is darker, none in light and none in black.
      const shade = smooth(0.1, 0.24, wide[i]) * (1 - smooth(0.36, 0.62, wide[i]));
      const stroke = Math.abs((((((x + y * 0.62) / (6.5 * scale)) % 1) + 1) % 1) - 0.5) * 2;
      const hatch = smooth(0.3 + wide[i], 0.55 + wide[i], stroke) * shade * look.hatch;
      let v = tone[i] * (1 - ink) * (1 - hatch * 2);
      if (look.wrapFade > 0) {
        const edge = Math.min(y / h, (h - 1 - y) / h);
        v *= smooth(0, look.wrapFade, edge);
      }
      v += (speck(x, y) - 0.5) * 2 * look.grain * Math.sqrt(clamp(v));
      const at = Math.round(clamp(v) * look.top * 255);
      const rgb = second[i] > 0.5 ? other[at] : first[at];
      for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.round(rgb[k] * 255);
    }
  return { out, levels: { from, to } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [raw, place, file, ...pairs] = process.argv.slice(2);
  const { PICTURES } = await import('./pictures.data.mjs');
  const own = { ...PICTURES[place]?.look };
  for (const p of pairs) {
    const [key, value] = p.split('=');
    own[key] = Number.isNaN(Number(value)) ? value : Number(value);
  }
  const { width, height } = SIZE;
  const data = await sharp(raw)
    .removeAlpha()
    .toColourspace('srgb')
    .resize(width, height, { fit: 'cover' })
    .raw()
    .toBuffer();
  const { out } = grade(data, width, height, place, own);
  const picture = sharp(out, { raw: { width, height, channels: 3 } });
  await (file.endsWith('.webp')
    ? picture.webp({ quality: 86, effort: 6, smartSubsample: false })
    : picture.png()
  ).toFile(file);
}
