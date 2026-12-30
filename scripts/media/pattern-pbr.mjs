#!/usr/bin/env node
/**
 * Converts a 1024x1024 generative heightfield (.png, .txt, .f32) into tiling neutral-grey
 * height, OpenGL Y-up normal, and roughness WebP maps, plus lit and 3x3 review sheets.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const SIZE = 1024;
const N = SIZE * SIZE;

/** Separable periodic box blur (3 passes approximate Gaussian) for curvature & leveling. */
function periodicBlur(src, radius) {
  const a = new Float32Array(src);
  const b = new Float32Array(N);
  const w = 2 * radius + 1;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < SIZE; y++) {
      const row = y * SIZE;
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += a[row + ((k + SIZE) % SIZE)];
      for (let x = 0; x < SIZE; x++) {
        b[row + x] = sum / w;
        sum += a[row + ((x + radius + 1) % SIZE)] - a[row + ((x - radius + SIZE) % SIZE)];
      }
    }
    for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += b[((k + SIZE) % SIZE) * SIZE + x];
      for (let y = 0; y < SIZE; y++) {
        a[y * SIZE + x] = sum / w;
        sum += b[((y + radius + 1) % SIZE) * SIZE + x] - b[((y - radius + SIZE) % SIZE) * SIZE + x];
      }
    }
  }
  return a;
}

/** Reads a PNG, whitespace-delimited float text (Pure Data), or raw Float32Array into Float32Array[N]. */
async function readHeight(file) {
  if (file.endsWith('.txt')) {
    const tokens = readFileSync(file, 'utf8').trim().split(/\s+/);
    const out = new Float32Array(N);
    for (let i = 0; i < N; i++) out[i] = Number(tokens[i % tokens.length]) || 0;
    return out;
  }
  if (file.endsWith('.f32')) {
    const buf = readFileSync(file);
    return new Float32Array(buf.buffer, buf.byteOffset, N);
  }
  const { data, info } = await sharp(file)
    .resize(SIZE, SIZE, { fit: 'fill', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = new Float32Array(N);
  const ch = info.channels;
  for (let i = 0; i < N; i++) {
    const o = i * ch;
    out[i] = ch >= 3 ? (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255 : data[o] / 255;
  }
  return out;
}

/** Removes macro brightness drift if 4x4 block range is large, then normalizes to [lo, hi]. */
function levelAndNormalize(raw, lo = 0.05, hi = 0.95) {
  const h = new Float32Array(raw);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < N; i++) {
    if (h[i] < min) min = h[i];
    if (h[i] > max) max = h[i];
  }
  const span = max - min || 1;
  for (let i = 0; i < N; i++) h[i] = (h[i] - min) / span;

  // Check 4x4 block uniformity; if any block drifts, blend out low-frequency bias.
  const blockRange = (arr) => {
    const b = new Float64Array(16);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) b[(y >> 8) * 4 + (x >> 8)] += arr[y * SIZE + x] / 65536;
    return Math.max(...b) - Math.min(...b);
  };
  if (blockRange(h) > 0.14) {
    const low = periodicBlur(h, 96);
    let mean = 0;
    for (let i = 0; i < N; i++) mean += h[i];
    mean /= N;
    for (let i = 0; i < N; i++) h[i] = h[i] - (low[i] - mean) * 0.85;
  }

  // Percentile clip (0.2% .. 99.8%) to prevent single-pixel spikes from flattening relief.
  const sample = new Float32Array(N >> 2);
  for (let i = 0; i < sample.length; i++) sample[i] = h[i << 2];
  sample.sort();
  const pLo = sample[Math.floor(sample.length * 0.002)];
  const pHi = sample[Math.floor(sample.length * 0.998)];
  const pSpan = pHi - pLo || 1;
  for (let i = 0; i < N; i++) {
    const t = Math.max(0, Math.min(1, (h[i] - pLo) / pSpan));
    h[i] = lo + t * (hi - lo);
  }
  return h;
}

/** Converts heightfield to OpenGL Y-up normal map (periodic 3x3 Scharr) and roughness map. */
function buildMaps(h, { strength = 6.0, roughMin = 0.28, roughMax = 0.86, invertRough = false }) {
  const heightPx = new Uint8Array(N * 3);
  const normalPx = new Uint8Array(N * 3);
  const roughPx = new Uint8Array(N * 3);
  const local = periodicBlur(h, 8);
  const at = (x, y) => h[((y + SIZE) & 1023) * SIZE + ((x + SIZE) & 1023)];

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const idx = y * SIZE + x;
      const hv = Math.round(Math.max(0, Math.min(1, h[idx])) * 255);
      const o = idx * 3;
      heightPx[o] = heightPx[o + 1] = heightPx[o + 2] = hv;

      const dx =
        (-3 * at(x - 1, y - 1) +
          3 * at(x + 1, y - 1) -
          10 * at(x - 1, y) +
          10 * at(x + 1, y) -
          3 * at(x - 1, y + 1) +
          3 * at(x + 1, y + 1)) /
        32;
      const dy =
        (-3 * at(x - 1, y - 1) -
          10 * at(x, y - 1) -
          3 * at(x + 1, y - 1) +
          3 * at(x - 1, y + 1) +
          10 * at(x, y + 1) +
          3 * at(x + 1, y + 1)) /
        32;

      // OpenGL Y-up: rising right -> nx < 0; rising top (smaller y) -> ny < 0 (so ny ~ +dy).
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      if (nz < 0.25) {
        const s = Math.sqrt(1 - 0.25 * 0.25) / Math.hypot(nx, ny);
        nx *= s;
        ny *= s;
        nz = 0.25;
      }
      normalPx[o] = Math.round((nx * 0.5 + 0.5) * 255);
      normalPx[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalPx[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);

      const cavity = Math.max(0, Math.min(1, (local[idx] - h[idx]) * 2.5 + 0.5));
      const baseRough = invertRough ? h[idx] : 1 - h[idx];
      const slope = Math.min(1, Math.hypot(dx, dy) * 5);
      const rNorm = Math.max(0, Math.min(1, baseRough * 0.65 + cavity * 0.25 + slope * 0.1));
      const rv = Math.round((roughMin + rNorm * (roughMax - roughMin)) * 255);
      roughPx[o] = roughPx[o + 1] = roughPx[o + 2] = rv;
    }
  }
  return { heightPx, normalPx, roughPx };
}

async function convertOne(input, outDir, opts) {
  mkdirSync(outDir, { recursive: true });
  const raw = await readHeight(input);
  const h = levelAndNormalize(raw);
  const { heightPx, normalPx, roughPx } = buildMaps(h, opts);
  const spec = { raw: { width: SIZE, height: SIZE, channels: 3 } };
  await Promise.all([
    sharp(heightPx, spec).webp({ quality: 94, effort: 5 }).toFile(join(outDir, 'height.webp')),
    sharp(normalPx, spec).webp({ lossless: true, effort: 5 }).toFile(join(outDir, 'normal.webp')),
    sharp(roughPx, spec).webp({ quality: 94, effort: 5 }).toFile(join(outDir, 'roughness.webp')),
  ]);
  console.log(`converted ${outDir}`);
}

/** Shades one pattern tile with raking directional light for visual review sheets. */
async function shadeTile(dir, outSize, repeat = 1) {
  const [hBuf, nBuf, rBuf] = await Promise.all(
    ['height', 'normal', 'roughness'].map((m) =>
      sharp(join(dir, `${m}.webp`))
        .raw()
        .toBuffer(),
    ),
  );
  const out = new Uint8Array(outSize * outSize * 3);
  const lx = 0.55;
  const ly = 0.58;
  const lz = 0.6;
  const lLen = Math.hypot(lx, ly, lz);
  const k = [lx / lLen, ly / lLen, lz / lLen];
  const hx = k[0];
  const hy = k[1];
  const hz = k[2] + 1;
  const hLen = Math.hypot(hx, hy, hz);
  const half = [hx / hLen, hy / hLen, hz / hLen];

  for (let y = 0; y < outSize; y++) {
    const sy = Math.floor(((y * repeat) / outSize) * SIZE) & 1023;
    for (let x = 0; x < outSize; x++) {
      const sx = Math.floor(((x * repeat) / outSize) * SIZE) & 1023;
      const si = (sy * SIZE + sx) * 3;
      const hVal = hBuf[si] / 255;
      const nx = (nBuf[si] / 255) * 2 - 1;
      const ny = (nBuf[si + 1] / 255) * 2 - 1;
      const nz = (nBuf[si + 2] / 255) * 2 - 1;
      const rough = rBuf[si] / 255;

      const ndl = Math.max(0, nx * k[0] + ny * k[1] + nz * k[2]);
      const ndh = Math.max(0, nx * half[0] + ny * half[1] + nz * half[2]);
      const shininess = 8 + (1 - rough) * (1 - rough) * 96;
      const spec = ndh ** shininess * (1 - rough * 0.75) * 0.55;
      const ao = 0.42 + 0.58 * hVal;
      const lum = Math.min(1, ao * (0.14 + 0.78 * ndl) + spec);
      const v = Math.round(lum ** (1 / 2.2) * 255);
      const oi = (y * outSize + x) * 3;
      out[oi] = Math.min(255, Math.round(v * 0.96));
      out[oi + 1] = v;
      out[oi + 2] = Math.min(255, Math.round(v * 1.04));
    }
  }
  return out;
}

async function buildSheets(patternsDir, reviewDir) {
  mkdirSync(reviewDir, { recursive: true });
  const { patterns: all } = JSON.parse(readFileSync(join(patternsDir, 'patterns.json'), 'utf8'));
  const patterns = all.filter((p) => existsSync(join(patternsDir, p.name, 'height.webp')));
  const cols = 4;
  const rows = Math.ceil(patterns.length / cols);
  const tile = 320;
  const pad = 16;
  const labelH = 38;
  const cellW = tile + pad;
  const cellH = tile + labelH + pad;
  const W = cols * cellW + pad;
  const H = rows * cellH + pad + 44;

  for (const [repeat, fileName, heading] of [
    [1, 'contact-sheet-lit.png', 'Collex Surface Pattern Library — Lit Relief (1x1)'],
    [3, 'tiling-3x3-sheet.png', 'Collex Surface Pattern Library — 3x3 Tiling Proof'],
  ]) {
    const composites = [];
    const labels = [
      `<text x="${pad}" y="30" fill="#e6eaf0" font-family="monospace" font-size="18" font-weight="bold">${heading}</text>`,
    ];
    for (let i = 0; i < patterns.length; i++) {
      const p = patterns[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = pad + col * cellW;
      const y = 44 + pad + row * cellH;
      const shaded = await shadeTile(join(patternsDir, p.name), tile, repeat);
      const png = await sharp(shaded, { raw: { width: tile, height: tile, channels: 3 } })
        .png()
        .toBuffer();
      composites.push({ input: png, left: x, top: y });
      labels.push(
        `<text x="${x}" y="${y + tile + 16}" fill="#f0f2f5" font-family="monospace" font-size="13" font-weight="bold">${p.name} [${p.tool}]</text>`,
        `<text x="${x}" y="${y + tile + 32}" fill="#9aa3ab" font-family="monospace" font-size="11">${p.zones.join(', ')}</text>`,
      );
    }
    const svg = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#0c0e12"/>${labels.join('')}</svg>`,
    );
    await sharp(svg).composite(composites).png().toFile(join(reviewDir, fileName));
    console.log(`wrote ${join(reviewDir, fileName)}`);
  }
}

/** Packs height, normal (RG), and roughness into one 1024x1024 RGBA WebP for runtime detail maps. */
async function packPattern(patternDir, outFile) {
  mkdirSync(resolve(outFile, '..'), { recursive: true });
  const [hBuf, nBuf, rBuf] = await Promise.all(
    ['height', 'normal', 'roughness'].map((m) =>
      sharp(join(patternDir, `${m}.webp`))
        .raw()
        .toBuffer(),
    ),
  );
  const rgba = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) {
    const s = i * 3;
    const d = i * 4;
    rgba[d] = nBuf[s]; // normal X
    rgba[d + 1] = nBuf[s + 1]; // normal Y
    rgba[d + 2] = rBuf[s]; // roughness
    rgba[d + 3] = hBuf[s]; // height / cavity
  }
  await sharp(rgba, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .webp({ quality: 92, alphaQuality: 92, effort: 5 })
    .toFile(outFile);
  console.log(`packed ${outFile}`);
}

const [, , cmd, ...rest] = process.argv;
if (cmd === 'convert') {
  const [input, outDir, ...flags] = rest;
  const opts = {};
  for (const f of flags) {
    const [k, v] = f.replace(/^--/, '').split('=');
    if (k === 'invertRough') opts.invertRough = v === '1' || v === 'true';
    else opts[k] = Number(v);
  }
  await convertOne(resolve(input), resolve(outDir), opts);
} else if (cmd === 'pack') {
  const [patternDir, outFile] = rest;
  await packPattern(resolve(patternDir), resolve(outFile));
} else if (cmd === 'sheets') {
  const [patternsDir, reviewDir] = rest;
  if (!existsSync(join(patternsDir, 'patterns.json'))) throw new Error('patterns.json missing');
  await buildSheets(resolve(patternsDir), resolve(reviewDir));
} else {
  console.error(
    'Usage: pattern-pbr.mjs convert <in> <outDir> | pack <patternDir> <out.webp> | sheets <patternsDir> <reviewDir>',
  );
  process.exit(1);
}
