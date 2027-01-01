/**
 * Draws the one wear sheet that every object shares (src/game/view/level/harmony/objectWear.ts): four grey
 * pictures, two by two, which the game reads as the four channels of one texture. Chips, higher towards their
 * middle, and grime that ran down and settled; below them scratches, and sixteen rubbed prints, four by four.
 * The first three repeat. There is no colour in it.
 *
 *   node scripts/object-wear.mjs [out.webp]
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const N = 1024;
const S = N / 512;
const out = process.argv[2] ?? path.resolve(import.meta.dirname, '../public/assets/field/wear.webp');

let seed = 90210;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const step = (a, b, v) => smooth(Math.max(0, Math.min(1, (v - a) / (b - a))));
const wrap = (v) => ((v % N) + N) % N;

/** Smooth noise that repeats; `x` and `y` are cells per repeat. */
function noise(x, y) {
  const grid = Float32Array.from({ length: x * y }, rnd);
  const at = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const [u, v] = [(i / N) * x, (j / N) * y];
      const [a, b] = [Math.floor(u), Math.floor(v)];
      const [s, t] = [smooth(u - a), smooth(v - b)];
      const g = (p, q) => grid[(q % y) * x + (p % x)];
      at[j * N + i] =
        (g(a, b) * (1 - s) + g(a + 1, b) * s) * (1 - t) + (g(a, b + 1) * (1 - s) + g(a + 1, b + 1) * s) * t;
    }
  return at;
}
const mix = (...layers) =>
  Float32Array.from({ length: N * N }, (_, i) => layers.reduce((sum, [map, k]) => sum + map[i] * k, 0));

// Chips: islands with a torn outline, many small ones round a few large.
const broad = noise(5, 5);
const torn = mix([noise(13, 13), 0.5], [noise(34, 34), 0.3], [noise(80, 80), 0.2]);
const chips = Float32Array.from(torn, (v, i) => step(0.6, 0.7, v + (broad[i] - 0.5) * 0.34));

// Grime: clouds, and runs that start somewhere and thin out on the way down.
const clouds = mix([noise(4, 4), 0.5], [noise(11, 11), 0.3], [noise(40, 40), 0.2]);
const runs = new Float32Array(N * N);
for (let k = 0; k < 70; k++) {
  let x = rnd() * N;
  const [top, length, width, force] = [
    rnd() * N,
    N * (0.12 + 0.5 * rnd()),
    (2 + 7 * rnd() ** 2) * S,
    0.3 + 0.6 * rnd(),
  ];
  for (let y = 0; y < length; y++) {
    x += (rnd() - 0.5) * 0.45 * S;
    const left = 1 - y / length;
    for (let i = Math.floor(x - width); i <= x + width; i++) {
      const p = wrap(Math.floor(top - y)) * N + wrap(i);
      runs[p] = Math.max(
        runs[p],
        force *
          Math.min(1, left * 1.6) *
          Math.min(1, (y + 4 * S) / (24 * S)) *
          smooth(Math.max(0, 1 - Math.abs(i - x) / (width + S))),
      );
    }
  }
}
const grime = Float32Array.from(clouds, (v, i) => Math.min(1, step(0.44, 0.78, v) * 0.75 + runs[i] * 0.6));

// Scratches: short strokes, most of them in one of two directions.
const lines = new Float32Array(N * N);
const reach = Math.ceil(S);
for (let k = 0; k < 110; k++) {
  const turn = (rnd() < 0.6 ? 0.35 : 2.5) + (rnd() - 0.5) * 0.9;
  const [length, force] = [(18 + 110 * rnd() ** 2) * S, 0.35 + 0.65 * rnd()];
  let [x, y] = [rnd() * N, rnd() * N];
  for (let s = 0; s < length; s += 0.5) {
    x += Math.cos(turn) * 0.5;
    y += Math.sin(turn) * 0.5;
    const val = force * Math.sin((Math.PI * s) / length);
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        const w = 1 - step(0.35 * S, 1.05 * S, Math.hypot(dx, dy));
        if (w <= 0) continue;
        const p = wrap(Math.floor(y) + dy) * N + wrap(Math.floor(x) + dx);
        lines[p] = Math.max(lines[p], val * w);
      }
  }
}

const text = (t, size, y = 64, x = 64) =>
  `<text x="${x}" y="${y + size * 0.36}" font-size="${size}" text-anchor="middle">${t}</text>`;
const rows = (list, x, y, gap, h) =>
  list.map((w, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="${h}"/>`).join('');
const code = (x, y, w, h) => {
  let s = '';
  for (let at = 0, k = 0; at < w; k++) {
    const wide = 2 + ((k * 7) % 5);
    if (k % 2 === 0) s += `<rect x="${x + at}" y="${y}" width="${Math.min(wide, w - at)}" height="${h}"/>`;
    at += wide;
  }
  return s;
};
const slant = (y, h, count) =>
  Array.from({ length: count }, (_, i) => {
    const x = 6 + (i * 116) / count;
    return `<path d="M${x} ${y + h}l${h * 0.5} ${-h}h${58 / count}l${-h * 0.5} ${h}z"/>`;
  }).join('');
const PRINTS = [
  text('07', 92),
  code(10, 26, 108, 48) + text('K 04-1187', 19, 92),
  slant(40, 44, 6),
  `<path d="M64 12l38 42h-24v34h-28v-34h-24z"/>${rows([76], 26, 100, 1, 12)}`,
  text('C3', 84),
  '<path d="M74 8L34 70h26l-10 50 46-68H68z"/>',
  text('KEEP', 40, 42) + text('SHUT', 40, 86),
  rows([104, 70, 92, 48, 84], 12, 24, 18, 8),
  `${text('LIFT', 44, 64)}<path d="M20 30l12-18 12 18zM84 30l12-18 12 18z"/>`,
  text('41', 92),
  '<path fill-rule="evenodd" d="M64 10L120 112H8zM64 36L30 98h68z"/><rect x="59" y="54" width="10" height="26"/><rect x="59" y="85" width="10" height="9"/>',
  text('B', 96, 60) + rows([92], 18, 110, 1, 8),
  slant(8, 26, 6) + slant(94, 26, 6),
  text('NO', 46, 40) + text('STEP', 38, 86),
  code(12, 14, 46, 46) + code(68, 14, 46, 46) + code(12, 68, 46, 46) + rows([46, 30, 40], 68, 70, 16, 8),
  text('VII', 72),
];
const CELL = N / 4;
const cells = PRINTS.map(
  (body, i) =>
    `<svg x="${(i % 4) * CELL}" y="${Math.floor(i / 4) * CELL}" width="${CELL}" height="${CELL}" viewBox="-8 -8 144 144">${body}</svg>`,
).join('');
const printed = await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}"><rect width="100%" height="100%"/><g fill="#fff" font-family="Liberation Sans Narrow, Ubuntu Condensed, sans-serif" font-weight="700">${cells}</g></svg>`,
  ),
)
  .greyscale()
  .raw()
  .toBuffer({ resolveWithObject: true });
const held = mix([noise(24, 24), 0.4], [noise(70, 70), 0.35], [noise(160, 160), 0.25]);

const pixels = Buffer.alloc(N * 2 * N * 2);
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
const prints = Float32Array.from(
  held,
  (v, i) => (printed.data[i * printed.info.channels] / 255) * step(0.36, 0.47, v),
);
for (const [k, map] of [chips, grime, lines, prints].entries())
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) pixels[((k >> 1) * N + y) * N * 2 + (k & 1) * N + x] = byte(map[y * N + x]);
await sharp(pixels, { raw: { width: N * 2, height: N * 2, channels: 1 } })
  .webp({ quality: 62, effort: 6 })
  .toFile(out);
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
