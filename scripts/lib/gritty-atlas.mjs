import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Document } from '@gltf-transform/core';
import { KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { inspect, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------------------
// Gritty Brutalist Material Library (MOOD.md + DESIGN.md + Collex-2hx)
// ---------------------------------------------------------------------------
export const SURFACE_PALETTE = {
  voidSoot: { baseHex: '#050608', altHex: '#0D0E12', rough: 0.9, metal: 0.04, pattern: 'soot' },
  charredObsidian: { baseHex: '#0B0C0F', altHex: '#17191E', rough: 0.84, metal: 0.14, pattern: 'soot' },
  rubberGrime: { baseHex: '#111216', altHex: '#1C1E24', rough: 0.88, metal: 0.04, pattern: 'weave' },
  wetConcrete: { baseHex: '#2A2E33', altHex: '#1B1E22', rough: 0.86, metal: 0.05, pattern: 'concrete' },
  weatheredConcrete: { baseHex: '#484C52', altHex: '#2D3035', rough: 0.82, metal: 0.06, pattern: 'concrete' },
  oxidizedIron: { baseHex: '#27292E', altHex: '#5C2C19', rough: 0.68, metal: 0.58, pattern: 'rust' },
  scarredSteel: { baseHex: '#5B616B', altHex: '#2C2F36', rough: 0.44, metal: 0.78, pattern: 'brushed' },
  tarnishedTitanium: { baseHex: '#7A8089', altHex: '#3A3E45', rough: 0.36, metal: 0.84, pattern: 'brushed' },
  weatheredZinc: { baseHex: '#8D9299', altHex: '#484C52', rough: 0.38, metal: 0.78, pattern: 'brushed' },
  corrodedOchre: { baseHex: '#9A7638', altHex: '#45594E', rough: 0.52, metal: 0.66, pattern: 'verdigris' },
  corrodedCopper: { baseHex: '#824628', altHex: '#3E5A50', rough: 0.56, metal: 0.62, pattern: 'verdigris' },
  burntRust: { baseHex: '#5E2A17', altHex: '#2B1610', rough: 0.78, metal: 0.34, pattern: 'rust' },
  bonePorcelain: { baseHex: '#CBC5B8', altHex: '#6E685D', rough: 0.42, metal: 0.04, pattern: 'craze' },
  chalkAsh: { baseHex: '#B8B4AA', altHex: '#6E6B64', rough: 0.78, metal: 0.04, pattern: 'concrete' },
  bakeliteGrime: { baseHex: '#968E7B', altHex: '#4A4338', rough: 0.76, metal: 0.08, pattern: 'concrete' },
  sackcloth: { baseHex: '#888276', altHex: '#4D4941', rough: 0.9, metal: 0.02, pattern: 'weave' },
  prussianSteel: { baseHex: '#182538', altHex: '#343A42', rough: 0.6, metal: 0.54, pattern: 'rust' },
  prussianCoat: { baseHex: '#141C29', altHex: '#0A0D14', rough: 0.84, metal: 0.08, pattern: 'weave' },
  verdigrisIron: { baseHex: '#25423E', altHex: '#162422', rough: 0.66, metal: 0.46, pattern: 'verdigris' },
  basaltPlum: { baseHex: '#28202F', altHex: '#141018', rough: 0.74, metal: 0.3, pattern: 'concrete' },
  ashFlesh: { baseHex: '#9B857D', altHex: '#685650', rough: 0.74, metal: 0.03, pattern: 'organic' },
  visceralSinew: { baseHex: '#682825', altHex: '#3A1312', rough: 0.48, metal: 0.04, pattern: 'organic' },
  oxbloodCloth: { baseHex: '#4F141E', altHex: '#1E080C', rough: 0.86, metal: 0.04, pattern: 'weave' },
  tarnishedPewter: { baseHex: '#8E9392', altHex: '#4A4E4E', rough: 0.32, metal: 0.72, pattern: 'brushed' },
  ironKelp: { baseHex: '#18221A', altHex: '#0D120E', rough: 0.86, metal: 0.06, pattern: 'organic' },
  darkGlass: { baseHex: '#0B1418', altHex: '#162830', rough: 0.12, metal: 0.32, pattern: 'soot' },
};

export const OPTIC_PALETTE = {
  emCrimson: {
    baseHex: '#FF2442',
    emissiveHex: '#FF2442',
    strength: 1.55,
    rough: 0.24,
    metal: 0.1,
    pattern: 'solid',
  },
  emCyan: {
    baseHex: '#18E0D0',
    emissiveHex: '#18E0D0',
    strength: 1.4,
    rough: 0.24,
    metal: 0.1,
    pattern: 'solid',
  },
  emAmber: {
    baseHex: '#E09030',
    emissiveHex: '#E09030',
    strength: 1.35,
    rough: 0.26,
    metal: 0.1,
    pattern: 'solid',
  },
  emIce: {
    baseHex: '#D0D6DF',
    emissiveHex: '#D0D6DF',
    strength: 1.25,
    rough: 0.22,
    metal: 0.08,
    pattern: 'solid',
  },
  emUv: {
    baseHex: '#8A68CC',
    emissiveHex: '#8A68CC',
    strength: 1.25,
    rough: 0.26,
    metal: 0.08,
    pattern: 'solid',
  },
  crtMonitor: {
    baseHex: '#081214',
    emissiveHex: '#18E0D0',
    strength: 1.35,
    rough: 0.12,
    metal: 0.2,
    pattern: 'crt',
  },
  driedBloodCord: {
    baseHex: '#6E0E1C',
    emissiveHex: '#3A060D',
    strength: 0.55,
    rough: 0.52,
    metal: 0.04,
    pattern: 'weave',
  },
};

export const GLASS_PALETTE = {
  smokedGlass: { baseHex: '#6E7C82', alpha: 0.3, rough: 0.18, metal: 0.14, pattern: 'scratchedGlass' },
  medusaMembrane: { baseHex: '#AEB5BC', alpha: 0.38, rough: 0.36, metal: 0.04, pattern: 'membrane' },
  ashTendril: { baseHex: '#BCB7AE', alpha: 0.72, rough: 0.48, metal: 0.04, pattern: 'tendril' },
};

function hexBytes(hex) {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function hexToLinearRgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function hash2d(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function lerpRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function evaluatePattern(spec, x, y, cellX, cellY, cellSize) {
  const n1 = hash2d(x, y);
  const n2 = hash2d(Math.floor(x / 3), Math.floor(y / 3));
  const streak = hash2d(Math.floor(x / 7), y);
  const base = hexBytes(spec.baseHex);
  const alt = hexBytes(spec.altHex ?? spec.baseHex);

  let rgb = base;
  let rough = spec.rough ?? 0.65;
  const metal = spec.metal ?? 0.2;
  let height = 0.5;

  switch (spec.pattern) {
    case 'soot': {
      const t = n2 > 0.72 ? 0.55 : n1 * 0.18;
      rgb = lerpRgb(base, alt, t);
      rough = Math.min(0.95, rough + (n1 - 0.5) * 0.08);
      height = 0.5 + (n1 - 0.5) * 0.16;
      break;
    }
    case 'rust': {
      const pit = n2 > 0.76 ? (n2 - 0.76) * 3.4 : 0;
      const t = Math.min(1, pit + (n1 - 0.5) * 0.14);
      rgb = lerpRgb(base, alt, Math.max(0, t));
      rough = Math.min(0.95, rough + pit * 0.22);
      height = 0.52 - pit * 0.32 + (n1 - 0.5) * 0.1;
      break;
    }
    case 'brushed': {
      const scratch = (streak - 0.5) * 0.26;
      const grime = n2 > 0.85 ? 0.25 : 0;
      rgb = lerpRgb(base, alt, Math.max(0, Math.min(1, grime + (scratch < 0 ? -scratch : 0))));
      if (scratch > 0) rgb = rgb.map((c) => c + scratch * 45);
      rough = Math.max(0.18, Math.min(0.85, rough + (streak - 0.5) * 0.12));
      height = 0.5 + scratch * 0.4;
      break;
    }
    case 'verdigris': {
      const patina = n2 > 0.68 && (cellX + cellY) % 3 !== 0 ? (n2 - 0.68) * 2.2 : 0;
      const streakPat = hash2d(cellX, Math.floor(cellY / 4)) > 0.78 ? 0.35 : 0;
      const t = Math.min(1, Math.max(patina, streakPat) + n1 * 0.08);
      rgb = lerpRgb(base, alt, t);
      rough = Math.min(0.92, rough + t * 0.28);
      height = 0.5 + (n2 - 0.5) * 0.22;
      break;
    }
    case 'craze': {
      // Hairline porcelain cracks & subtle grime smudges
      const diag1 = Math.abs(((cellX * 3 + cellY * 5) % 29) - 14);
      const diag2 = Math.abs(((cellX * 5 - cellY * 2 + 256) % 37) - 18);
      const isCrack = (diag1 === 0 && n2 > 0.35) || (diag2 === 0 && n2 > 0.45);
      const smudge = n2 > 0.82 ? 0.28 : 0;
      rgb = isCrack ? lerpRgb(base, alt, 0.72) : lerpRgb(base, alt, smudge + n1 * 0.06);
      rough = isCrack ? 0.72 : rough + smudge * 0.2;
      height = isCrack ? 0.18 : 0.52 + (n1 - 0.5) * 0.06;
      break;
    }
    case 'concrete': {
      const pit = n2 > 0.7 ? 0.45 : n1 * 0.2;
      rgb = lerpRgb(base, alt, pit);
      rough = Math.min(0.95, rough + (n1 - 0.5) * 0.1);
      height = 0.5 + (n1 - 0.5) * 0.26 - (n2 > 0.82 ? 0.2 : 0);
      break;
    }
    case 'weave': {
      const rib = (cellX + cellY) % 2 === 0 ? 0.08 : 0;
      const stain = n2 > 0.78 ? 0.32 : 0;
      rgb = lerpRgb(base, alt, Math.min(1, rib + stain + n1 * 0.06));
      height = 0.5 + ((cellX + cellY) % 2 === 0 ? 0.1 : -0.1);
      break;
    }
    case 'organic': {
      const vein = Math.sin(cellX * 0.28 + n2 * 2.2) * Math.cos(cellY * 0.28) > 0.45 ? 0.45 : 0.1;
      rgb = lerpRgb(base, alt, vein + n1 * 0.08);
      height = 0.5 + vein * 0.25;
      break;
    }
    default:
      break;
  }

  // Keep cell boundary seam clean inside cellSize
  void cellSize;
  return { rgb, rough, metal, height };
}

/**
 * Generates a 256x256 4x4 grid texture set for Material 1 (`surface_atlas`).
 * Optionally includes an emissive atlas if any slots are in `OPTIC_PALETTE` (for glass-shell enemies).
 */
async function buildSurfaceAtlasTextures(slots, roughnessFactor, metallicFactor, includeEmissive) {
  const size = 256;
  const cols = 4;
  const rows = 4;
  const cellSize = size / cols;

  const baseBuf = Buffer.alloc(size * size * 4);
  const mrBuf = Buffer.alloc(size * size * 4);
  const heightMap = new Float32Array(size * size);
  const emBuf = includeEmissive ? Buffer.alloc(size * size * 4) : null;

  for (let y = 0; y < size; y++) {
    const row = Math.min(rows - 1, Math.floor(y / cellSize));
    const cy = y % cellSize;
    for (let x = 0; x < size; x++) {
      const col = Math.min(cols - 1, Math.floor(x / cellSize));
      const cx = x % cellSize;
      const cellIdx = row * cols + col;
      const slot = slots[cellIdx] ?? slots[0];
      const idx = (y * size + x) * 4;

      let rgb = [40, 42, 46];
      let rough = 0.7;
      let metal = 0.2;
      let height = 0.5;
      let emRgb = [0, 0, 0];

      if (slot.kind === 'surface') {
        const res = evaluatePattern(slot.spec, x, y, cx, cy, cellSize);
        rgb = res.rgb;
        rough = res.rough;
        metal = res.metal;
        height = res.height;
      } else if (slot.kind === 'optic') {
        const os = slot.spec;
        rough = os.rough;
        metal = os.metal;
        if (os.pattern === 'crt') {
          const isBorder = cx < 6 || cy < 6 || cx > cellSize - 6 || cy > cellSize - 6;
          const isScan = cy % 4 === 0;
          const waveY = Math.round(cellSize * 0.5 + Math.sin((cx / cellSize) * Math.PI * 3) * 8);
          const isWave = !isBorder && Math.abs(cy - waveY) <= 1;
          rgb = hexBytes(os.baseHex);
          emRgb = isWave ? hexBytes(os.emissiveHex) : isScan && !isBorder ? [6, 36, 36] : [0, 0, 0];
        } else {
          rgb = hexBytes(os.baseHex);
          emRgb = hexBytes(os.emissiveHex);
        }
      }

      baseBuf[idx] = clampByte(rgb[0]);
      baseBuf[idx + 1] = clampByte(rgb[1]);
      baseBuf[idx + 2] = clampByte(rgb[2]);
      baseBuf[idx + 3] = 255;

      // Encode relative to glTF material roughnessFactor / metallicFactor
      const gVal = roughnessFactor > 0 ? Math.min(1, rough / roughnessFactor) : 0;
      const bVal = metallicFactor > 0 ? Math.min(1, metal / metallicFactor) : 0;
      mrBuf[idx] = 255;
      mrBuf[idx + 1] = clampByte(gVal * 255);
      mrBuf[idx + 2] = clampByte(bVal * 255);
      mrBuf[idx + 3] = 255;

      heightMap[y * size + x] = height;

      if (emBuf) {
        emBuf[idx] = clampByte(emRgb[0]);
        emBuf[idx + 1] = clampByte(emRgb[1]);
        emBuf[idx + 2] = clampByte(emRgb[2]);
        emBuf[idx + 3] = 255;
      }
    }
  }

  // Derive subtle tangent-space normal map from heightMap (keeping cell borders flat)
  const norBuf = Buffer.alloc(size * size * 4);
  const strength = 1.65;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const cx = x % cellSize;
      const cy = y % cellSize;
      if (cx === 0 || cx === cellSize - 1 || cy === 0 || cy === cellSize - 1) {
        norBuf[idx] = 128;
        norBuf[idx + 1] = 128;
        norBuf[idx + 2] = 255;
        norBuf[idx + 3] = 255;
        continue;
      }
      const hL = heightMap[y * size + (x - 1)];
      const hR = heightMap[y * size + (x + 1)];
      const hU = heightMap[(y - 1) * size + x];
      const hD = heightMap[(y + 1) * size + x];
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, nz);
      norBuf[idx] = clampByte((dx * invLen * 0.5 + 0.5) * 255);
      norBuf[idx + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      norBuf[idx + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
      norBuf[idx + 3] = 255;
    }
  }

  const toPng = (buf) =>
    sharp(buf, { raw: { width: size, height: size, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    baseColorPng: await toPng(baseBuf),
    mrPng: await toPng(mrBuf),
    normalPng: await toPng(norBuf),
    emissivePng: emBuf ? await toPng(emBuf) : null,
  };
}

/**
 * Generates a 128x128 2x2 grid texture set for Material 2 (`optics_atlas` or `glass_shell`).
 */
async function buildSecondaryAtlasTextures(slots, isGlass, singleOpticColor) {
  const size = 128;
  const cols = 2;
  const rows = 2;
  const cellSize = size / cols;

  const baseBuf = Buffer.alloc(size * size * 4);
  const mrBuf = Buffer.alloc(size * size * 4);
  const emBuf = isGlass ? null : Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    const row = Math.min(rows - 1, Math.floor(y / cellSize));
    const cy = y % cellSize;
    for (let x = 0; x < size; x++) {
      const col = Math.min(cols - 1, Math.floor(x / cellSize));
      const cx = x % cellSize;
      const cellIdx = row * cols + col;
      const slot = slots[cellIdx] ?? slots[0];
      const idx = (y * size + x) * 4;
      const n = hash2d(x, y);

      let rgb = [200, 200, 200];
      let alpha = 255;
      let rough = 0.25;
      let metal = 0.1;
      let emRgb = [0, 0, 0];

      if (isGlass && slot) {
        const gs = slot.spec;
        rgb = hexBytes(gs.baseHex);
        rough = gs.rough + (n - 0.5) * 0.08;
        metal = gs.metal;
        const scratch = hash2d(Math.floor(x / 5), y) > 0.9 ? 22 : 0;
        rgb = rgb.map((c) => c + scratch + (n - 0.5) * 14);
        alpha = clampByte(gs.alpha * 255);
      } else if (slot) {
        const os = slot.spec;
        rough = os.rough;
        metal = os.metal;
        if (os.pattern === 'crt') {
          const isBorder = cx < 6 || cy < 6 || cx > cellSize - 6 || cy > cellSize - 6;
          const isScan = cy % 4 === 0;
          const waveY = Math.round(cellSize * 0.5 + Math.sin((cx / cellSize) * Math.PI * 3) * 8);
          const isWave = !isBorder && Math.abs(cy - waveY) <= 1;
          rgb = hexBytes(os.baseHex);
          const targetEm = singleOpticColor ? [255, 255, 255] : hexBytes(os.emissiveHex);
          emRgb = isWave
            ? targetEm
            : isScan && !isBorder
              ? targetEm.map((c) => Math.round(c * 0.14))
              : [0, 0, 0];
        } else {
          rgb = hexBytes(os.baseHex);
          emRgb = singleOpticColor ? [255, 255, 255] : hexBytes(os.emissiveHex);
        }
      }

      baseBuf[idx] = clampByte(rgb[0]);
      baseBuf[idx + 1] = clampByte(rgb[1]);
      baseBuf[idx + 2] = clampByte(rgb[2]);
      baseBuf[idx + 3] = alpha;

      mrBuf[idx] = 255;
      mrBuf[idx + 1] = clampByte(rough * 255);
      mrBuf[idx + 2] = clampByte(metal * 255);
      mrBuf[idx + 3] = 255;

      if (emBuf) {
        emBuf[idx] = clampByte(emRgb[0]);
        emBuf[idx + 1] = clampByte(emRgb[1]);
        emBuf[idx + 2] = clampByte(emRgb[2]);
        emBuf[idx + 3] = 255;
      }
    }
  }

  const toPng = (buf) =>
    sharp(buf, { raw: { width: size, height: size, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    baseColorPng: await toPng(baseBuf),
    mrPng: await toPng(mrBuf),
    emissivePng: emBuf ? await toPng(emBuf) : null,
  };
}

/** Remaps a geometry's UVs cleanly into a sub-cell of an atlas grid without out-of-cell bleed. */
export function remapUvToCell(geo, col, row, cols, rows, margin = 0.14) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const spanU = maxU - minU;
  const spanV = maxV - minV;
  const u0 = (col + margin) / cols;
  const u1 = (col + 1 - margin) / cols;
  const v0 = (row + margin) / rows;
  const v1 = (row + 1 - margin) / rows;

  for (let i = 0; i < uv.count; i++) {
    const nu = spanU > 1e-5 ? (uv.getX(i) - minU) / spanU : 0.5;
    const nv = spanV > 1e-5 ? (uv.getY(i) - minV) / spanV : 0.5;
    uv.setXY(i, u0 + nu * (u1 - u0), v0 + nv * (v1 - v0));
  }
  uv.needsUpdate = true;
}

/**
 * Consolidates arbitrary multi-part buckets (`{ part, mat, geos }`) into at most 2 PBR atlas materials,
 * writes Meshopt-compressed GLB, and validates with `gltf-transform validate` + `asset-lint.mjs`.
 */
export async function exportGrittyAtlasGlb({
  id,
  buckets,
  io,
  cliPath,
  assetLintPath,
  tmpDir,
  outPath,
  maxTris = 4000,
  roughnessFactor = 0.85,
  metallicFactor = 0.65,
}) {
  // Classify all material keys used in this asset into Material 1 vs Material 2.
  const usedGlassKeys = [];
  const usedOpticKeys = [];
  const usedSurfaceKeys = [];

  for (const { mat } of buckets.values()) {
    if (GLASS_PALETTE[mat]) {
      if (!usedGlassKeys.includes(mat)) usedGlassKeys.push(mat);
    } else if (OPTIC_PALETTE[mat]) {
      if (!usedOpticKeys.includes(mat)) usedOpticKeys.push(mat);
    } else if (SURFACE_PALETTE[mat]) {
      if (!usedSurfaceKeys.includes(mat)) usedSurfaceKeys.push(mat);
    } else {
      throw new Error(`[gritty-atlas] Unknown material key '${mat}' in ${id}`);
    }
  }

  const hasGlass = usedGlassKeys.length > 0;
  // If glass is present, Material 2 = glass_shell (BLEND) and Material 1 = surface_atlas (+ emissive optic slots).
  // Otherwise, Material 1 = surface_atlas and Material 2 = optics_atlas (if any optics exist).
  const mat1Slots = [];
  const mat2Slots = [];
  const keyToSlot = new Map();

  for (const key of usedSurfaceKeys) {
    const idx = mat1Slots.length;
    if (idx >= 16) throw new Error(`[gritty-atlas] Too many surface slots (>16) in ${id}`);
    mat1Slots.push({ key, kind: 'surface', spec: SURFACE_PALETTE[key] });
    keyToSlot.set(key, { matGroup: 'surface', col: idx % 4, row: Math.floor(idx / 4), cols: 4, rows: 4 });
  }

  if (hasGlass) {
    for (const key of usedOpticKeys) {
      const idx = mat1Slots.length;
      if (idx >= 16) throw new Error(`[gritty-atlas] Too many surface+optic slots (>16) in ${id}`);
      mat1Slots.push({ key, kind: 'optic', spec: OPTIC_PALETTE[key] });
      keyToSlot.set(key, { matGroup: 'surface', col: idx % 4, row: Math.floor(idx / 4), cols: 4, rows: 4 });
    }
    for (const key of usedGlassKeys) {
      const idx = mat2Slots.length;
      if (idx >= 4) throw new Error(`[gritty-atlas] Too many glass slots (>4) in ${id}`);
      mat2Slots.push({ key, kind: 'glass', spec: GLASS_PALETTE[key] });
      keyToSlot.set(key, { matGroup: 'secondary', col: idx % 2, row: Math.floor(idx / 2), cols: 2, rows: 2 });
    }
  } else {
    for (const key of usedOpticKeys) {
      const idx = mat2Slots.length;
      if (idx >= 4) throw new Error(`[gritty-atlas] Too many optic slots (>4) in ${id}`);
      mat2Slots.push({ key, kind: 'optic', spec: OPTIC_PALETTE[key] });
      keyToSlot.set(key, { matGroup: 'secondary', col: idx % 2, row: Math.floor(idx / 2), cols: 2, rows: 2 });
    }
  }

  // Group geometries by (partName, matGroup) and remap UVs to each key's atlas cell
  /** @type {Map<string, { part: string, matGroup: 'surface' | 'secondary', geos: THREE.BufferGeometry[] }>} */
  const consolidated = new Map();
  for (const { part, mat, geos } of buckets.values()) {
    const mapping = keyToSlot.get(mat);
    const cKey = `${part}::${mapping.matGroup}`;
    let group = consolidated.get(cKey);
    if (!group) {
      group = { part, matGroup: mapping.matGroup, geos: [] };
      consolidated.set(cKey, group);
    }
    for (const g of geos) {
      remapUvToCell(g, mapping.col, mapping.row, mapping.cols, mapping.rows);
      group.geos.push(g);
    }
  }

  const doc = new Document();
  const buffer = doc.createBuffer(id);
  const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
  const scene = doc.createScene(id);
  const rootNode = doc.createNode(id);
  scene.addChild(rootNode);

  // Build Material 1: surface_atlas
  let surfaceMat = null;
  if (mat1Slots.length > 0) {
    const includeEmissive = hasGlass && usedOpticKeys.length > 0;
    const surfTex = await buildSurfaceAtlasTextures(
      mat1Slots,
      roughnessFactor,
      metallicFactor,
      includeEmissive,
    );
    const baseTex = doc
      .createTexture(`${id}_surf_baseColor`)
      .setImage(surfTex.baseColorPng)
      .setMimeType('image/png');
    const mrTex = doc.createTexture(`${id}_surf_mr`).setImage(surfTex.mrPng).setMimeType('image/png');
    const norTex = doc
      .createTexture(`${id}_surf_normal`)
      .setImage(surfTex.normalPng)
      .setMimeType('image/png');

    surfaceMat = doc
      .createMaterial(`${id}_surface_atlas`)
      .setBaseColorFactor([1, 1, 1, 1])
      .setRoughnessFactor(roughnessFactor)
      .setMetallicFactor(metallicFactor)
      .setBaseColorTexture(baseTex)
      .setMetallicRoughnessTexture(mrTex)
      .setNormalTexture(norTex)
      .setNormalScale(0.75);

    if (includeEmissive && surfTex.emissivePng) {
      const emTex = doc
        .createTexture(`${id}_surf_emissive`)
        .setImage(surfTex.emissivePng)
        .setMimeType('image/png');
      const maxStr = Math.max(...usedOpticKeys.map((k) => OPTIC_PALETTE[k].strength));
      surfaceMat.setEmissiveFactor([1, 1, 1]).setEmissiveTexture(emTex);
      if (maxStr !== 1) {
        surfaceMat.setExtension(
          'KHR_materials_emissive_strength',
          emissiveExt.createEmissiveStrength().setEmissiveStrength(maxStr),
        );
      }
    }
  }

  // Build Material 2: optics_atlas OR glass_shell
  let secondaryMat = null;
  if (mat2Slots.length > 0) {
    const singleOpticColor = !hasGlass && mat2Slots.length === 1;
    const secTex = await buildSecondaryAtlasTextures(mat2Slots, hasGlass, singleOpticColor);
    const baseTex = doc
      .createTexture(`${id}_sec_baseColor`)
      .setImage(secTex.baseColorPng)
      .setMimeType('image/png');
    const mrTex = doc.createTexture(`${id}_sec_mr`).setImage(secTex.mrPng).setMimeType('image/png');

    secondaryMat = doc
      .createMaterial(hasGlass ? `${id}_glass_shell` : `${id}_optics_atlas`)
      .setBaseColorFactor([1, 1, 1, 1])
      .setRoughnessFactor(1.0)
      .setMetallicFactor(1.0)
      .setBaseColorTexture(baseTex)
      .setMetallicRoughnessTexture(mrTex);

    if (hasGlass) {
      secondaryMat.setAlphaMode('BLEND').setDoubleSided(true);
    } else if (secTex.emissivePng) {
      const emTex = doc
        .createTexture(`${id}_sec_emissive`)
        .setImage(secTex.emissivePng)
        .setMimeType('image/png');
      const primaryOptic = mat2Slots[0].spec;
      const maxStr = Math.max(...mat2Slots.map((s) => s.spec.strength));
      secondaryMat
        .setEmissiveFactor(singleOpticColor ? hexToLinearRgb(primaryOptic.emissiveHex) : [1, 1, 1])
        .setEmissiveTexture(emTex);
      if (maxStr !== 1) {
        secondaryMat.setExtension(
          'KHR_materials_emissive_strength',
          emissiveExt.createEmissiveStrength().setEmissiveStrength(maxStr),
        );
      }
    }
  }

  // Build meshes & primitives
  /** @type {Map<string, import('@gltf-transform/core').Mesh>} */
  const partMeshes = new Map();
  for (const { part, matGroup, geos } of consolidated.values()) {
    const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) for (const g of geos) g.dispose();

    const posArr = new Float32Array(geo.attributes.position.array);
    const norArr = new Float32Array(geo.attributes.normal.array);
    const uvArr = new Float32Array(geo.attributes.uv.array);
    const count = geo.attributes.position.count;
    const idxArr = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    for (let i = 0; i < count; i++) idxArr[i] = i;

    const posAcc = doc.createAccessor(`${part}_pos`).setType('VEC3').setArray(posArr).setBuffer(buffer);
    const norAcc = doc.createAccessor(`${part}_nor`).setType('VEC3').setArray(norArr).setBuffer(buffer);
    const uvAcc = doc.createAccessor(`${part}_uv`).setType('VEC2').setArray(uvArr).setBuffer(buffer);
    const idxAcc = doc.createAccessor(`${part}_idx`).setType('SCALAR').setArray(idxArr).setBuffer(buffer);

    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', posAcc)
      .setAttribute('NORMAL', norAcc)
      .setAttribute('TEXCOORD_0', uvAcc)
      .setIndices(idxAcc)
      .setMaterial(matGroup === 'surface' ? surfaceMat : secondaryMat);

    let mesh = partMeshes.get(part);
    if (!mesh) {
      mesh = doc.createMesh(part);
      const node = doc.createNode(part).setMesh(mesh);
      rootNode.addChild(node);
      partMeshes.set(part, mesh);
    }
    mesh.addPrimitive(prim);
    geo.dispose();
  }

  await doc.transform(weld());

  const rawPath = path.join(tmpDir, `${id}.raw.glb`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await io.write(rawPath, doc);

  // Meshopt compress while preserving named nodes and <= 2 atlas materials
  execFileSync(
    cliPath,
    [
      'optimize',
      rawPath,
      outPath,
      '--compress',
      'meshopt',
      '--flatten',
      'false',
      '--join',
      'false',
      '--palette',
      'false',
      '--simplify',
      'false',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );

  // Validate with gltf-transform validate (0 errors)
  const valOut = execFileSync(cliPath, ['validate', outPath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (!/No errors found/.test(valOut)) {
    throw new Error(`Validation failed for ${outPath}:\n${valOut}`);
  }

  // Run character asset-lint
  execFileSync(process.execPath, [assetLintPath, outPath, 'character'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const finalDoc = await io.read(outPath);
  const report = inspect(finalDoc);
  const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
  const materials = report.materials.properties.length;
  const bytes = fs.statSync(outPath).size;
  const minY = report.scenes.properties[0]?.bboxMin?.[1] ?? 0;

  if (tris > maxTris) {
    throw new Error(`${id}: ${tris} tris exceeds max budget (${maxTris})`);
  }
  if (materials > 2) {
    throw new Error(`${id}: ${materials} materials exceeds budget (2)`);
  }
  if (Math.abs(minY) > 0.05) {
    throw new Error(`${id}: pivot not on ground (minY = ${minY})`);
  }

  return {
    id,
    tris,
    materials,
    bytes,
    kb: (bytes / 1024).toFixed(1),
    minY: minY.toFixed(4),
    valid: true,
  };
}
