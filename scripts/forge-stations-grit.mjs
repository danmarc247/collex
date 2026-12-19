#!/usr/bin/env node
/**
 * Deterministic Brutalist-Industrial Outpost-04 Hub Station GLB Forge for Collex (`Collex-2hx`).
 *
 * Generates 4 validated, Meshopt + WebP compressed station/console GLBs in `public/assets/props/`:
 *  1. grit_station_workbench.glb      — heavy steel weapon-calibration bench with vise, bolted plate top, cable rack & hooded amber task lamp
 *  2. grit_station_telemetry_rack.glb — dual-bay brutalist telemetry/patch-bay console with angled dark anti-glare monitors, rotary knobs & bundled rubber patch cables
 *  3. grit_station_salvage_press.glb  — industrial hydraulic scrap-salvage press with oxidized steel frame, iron hopper chute & weathered hazard stripe trim
 *  4. grit_station_supply_locker.glb  — battered bolted steel quartermaster supply locker with louvered vents, padlocked bar & stenciled crate base
 *
 * Budget & conventions (`MOOD.md` `ref-15`/`ref-16` + `DESIGN.md` + `Collex-2hx`):
 *  - <= 2,500 tris each, 1 shared 512x512 4x4 PBR + normal + pinpoint-diode emissive atlas
 *  - +Y up, +Z front, ground-centered pivot (minY = 0, X/Z centered at 0)
 *  - Pipeline: Three.js BufferGeometry -> GLTFExporter -> PBR/normal/emissive atlas injection
 *           -> gltf-transform optimize --compress meshopt --texture-compress webp
 *           -> gltf-transform validate (0 errors) -> asset-lint.mjs prop check.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { inspect } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { remapUvToCell } from './lib/gritty-atlas.mjs';

// Minimal Node polyfill so Three.js GLTFExporter can serialize binary Blobs without DOM.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    constructor() {
      this.result = null;
      this.onload = null;
      this.onloadend = null;
      this.onerror = null;
    }
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          this.onload?.();
          this.onloadend?.();
        })
        .catch((err) => {
          this.onerror?.(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
          this.onload?.();
          this.onloadend?.();
        })
        .catch((err) => {
          this.onerror?.(err);
        });
    }
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'props');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const ASSET_LINT = path.join(ROOT, 'scripts', 'asset-lint.mjs');
const TRI_BUDGET = 2500;
const ATLAS_SIZE = 512;

const ALONG_Z = [Math.PI / 2, 0, 0];

// ---------------------------------------------------------------------------
// Single 4x4 Brutalist Station PBR + Normal + Pinpoint-Diode Atlas (`grit_station_atlas`)
// ---------------------------------------------------------------------------
const SUB_MATERIALS = {
  // Row 0: Concrete base, vulcanized rubber, soot shadow, dark anti-glare monitor
  castConcrete: { mat: 'grit_station_atlas', col: 0, row: 0 },
  darkRubber: { mat: 'grit_station_atlas', col: 1, row: 0 },
  voidSoot: { mat: 'grit_station_atlas', col: 2, row: 0 },
  darkAntiGlareScreen: { mat: 'grit_station_atlas', col: 3, row: 0 },

  // Row 1: Forged iron, oxidized steel, scarred machined steel, heavy rust
  darkIron: { mat: 'grit_station_atlas', col: 0, row: 1 },
  oxidizedSteel: { mat: 'grit_station_atlas', col: 1, row: 1 },
  scarredSteel: { mat: 'grit_station_atlas', col: 2, row: 1 },
  rustedIron: { mat: 'grit_station_atlas', col: 3, row: 1 },

  // Row 2: Braided conduit, oxidized copper, olive crate enamel, weathered hazard stripe
  braidedCable: { mat: 'grit_station_atlas', col: 0, row: 2 },
  oxidizedCopper: { mat: 'grit_station_atlas', col: 1, row: 2 },
  crateOlive: { mat: 'grit_station_atlas', col: 2, row: 2 },
  hazardTrim: { mat: 'grit_station_atlas', col: 3, row: 2 },

  // Row 3: Analog patch-bay face, stenciled datum plate, hooded amber & crimson diodes
  patchBayFace: { mat: 'grit_station_atlas', col: 0, row: 3 },
  stencilPlate: { mat: 'grit_station_atlas', col: 1, row: 3 },
  diodeAmber: { mat: 'grit_station_atlas', col: 2, row: 3 },
  diodeCrimson: { mat: 'grit_station_atlas', col: 3, row: 3 },
};

// ---------------------------------------------------------------------------
// Deterministic Noise & Procedural Weathered Station Atlas Generator
// ---------------------------------------------------------------------------
function hash2d(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fbm2d(x, y, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const fx = x * freq;
    const fy = y * freq;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = hash2d(ix, iy);
    const b = hash2d(ix + 1, iy);
    const c = hash2d(ix, iy + 1);
    const d = hash2d(ix + 1, iy + 1);
    const v = (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
    sum += v * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

async function buildGritStationAtlas() {
  const S = ATLAS_SIZE;
  const cell = S / 4;

  const baseBuf = Buffer.alloc(S * S * 4);
  const mrBuf = Buffer.alloc(S * S * 4);
  const emBuf = Buffer.alloc(S * S * 4);
  const heightField = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const row = Math.min(3, Math.floor(y / cell));
    const ly = y % cell;
    const qy = ly / cell;
    for (let x = 0; x < S; x++) {
      const col = Math.min(3, Math.floor(x / cell));
      const lx = x % cell;
      const qx = lx / cell;
      const idx = (y * S + x) * 4;

      const micro = hash2d(x, y) - 0.5;
      const blotch = fbm2d(x * 0.08, y * 0.08, 3);
      const fine = fbm2d(x * 0.24, y * 0.24, 2);
      const streak = hash2d(Math.floor(lx / 8), ly * 3) > 0.88 ? 1 : 0;
      const drip = fbm2d(lx * 0.28, ly * 0.04, 2);

      let r = 40;
      let g = 42;
      let b = 46;
      let rough = 0.8;
      let metal = 0.1;
      let h = 0.5;
      let er = 0;
      let eg = 0;
      let eb = 0;

      if (row === 0 && col === 0) {
        // castConcrete: raw brutalist concrete pad with formwork seams & oil smudges
        const seam = ly % 32 < 2 ? -18 : 0;
        const pit = fine < 0.24 ? -14 : 0;
        const grit = micro * 14 + (blotch - 0.5) * 22;
        r = 68 + seam + pit + grit;
        g = 71 + seam + pit + grit;
        b = 76 + seam + pit + grit;
        rough = 0.88 + (1 - fine) * 0.08;
        metal = 0.04;
        h = 0.5 + seam * 0.015 + pit * 0.018 + (fine - 0.5) * 0.26;
      } else if (row === 0 && col === 1) {
        // darkRubber: ribbed matte vulcanized rubber cables & grip pads
        const rib = (lx + ly) % 6 < 2 ? -4 : 3;
        const scuff = blotch < 0.34 ? 8 : 0;
        r = 17 + rib + scuff + micro * 5;
        g = 18 + rib + scuff + micro * 5;
        b = 21 + rib + scuff + micro * 5;
        rough = 0.88;
        metal = 0.03;
        h = 0.48 + rib * 0.03 + micro * 0.08;
      } else if (row === 0 && col === 2) {
        // voidSoot: pitch-dark matte cavity, louvered backing & monitor hood shadow
        const soot = blotch > 0.6 ? 5 : -3;
        r = 9 + soot + micro * 4;
        g = 10 + soot + micro * 4;
        b = 12 + soot + micro * 4;
        rough = 0.94;
        metal = 0.04;
        h = 0.48 + (fine - 0.5) * 0.14;
      } else if (row === 0 && col === 3) {
        // darkAntiGlareScreen: muted anti-glare obsidian CRT/monitor glass with faint analog trace
        const bezel = qx < 0.08 || qx > 0.92 || qy < 0.08 || qy > 0.92;
        const scan = ly % 4 === 0 ? -3 : 0;
        const grid = !bezel && (lx % 24 === 0 || ly % 24 === 0);
        const waveY = 0.52 + Math.sin(qx * Math.PI * 3.0) * 0.12 + Math.cos(qx * Math.PI * 7.0) * 0.04;
        const trace = !bezel && Math.abs(qy - waveY) < 0.018;
        if (bezel) {
          r = 16 + micro * 4;
          g = 18 + micro * 4;
          b = 21 + micro * 4;
          rough = 0.72;
          metal = 0.25;
          h = 0.56;
        } else {
          r = 10 + scan + (grid ? 8 : 0) + micro * 3;
          g = 14 + scan + (grid ? 12 : 0) + micro * 3;
          b = 16 + scan + (grid ? 13 : 0) + micro * 3;
          rough = 0.32 + (fine - 0.5) * 0.08;
          metal = 0.14;
          h = 0.46;
          if (trace) {
            er = 24;
            eg = 98;
            eb = 92;
          } else if (grid) {
            er = 4;
            eg = 16;
            eb = 16;
          }
        }
      } else if (row === 1 && col === 0) {
        // darkIron: heavy cast dark industrial iron with oil grime & edge scuff
        const oil = blotch < 0.42 ? -9 : 0;
        const edgeWear = streak * 16;
        r = 28 + oil + edgeWear + (fine - 0.5) * 12 + micro * 6;
        g = 30 + oil + edgeWear + (fine - 0.5) * 12 + micro * 6;
        b = 35 + oil + edgeWear + (fine - 0.5) * 13 + micro * 6;
        rough = 0.68 + (1 - fine) * 0.12 - streak * 0.1;
        metal = 0.74;
        h = 0.5 + streak * 0.2 + (fine - 0.5) * 0.22;
      } else if (row === 1 && col === 1) {
        // oxidizedSteel: dark weathered plate steel with oil drips & weld heat discoloration
        const dripDark = drip < 0.38 ? -16 : 0;
        const rustSpeck = blotch > 0.72 ? 1 : 0;
        r = 66 + dripDark + rustSpeck * 24 + streak * 14 + (fine - 0.5) * 14 + micro * 6;
        g = 70 + dripDark + rustSpeck * 6 + streak * 14 + (fine - 0.5) * 14 + micro * 6;
        b = 76 + dripDark - rustSpeck * 6 + streak * 15 + (fine - 0.5) * 14 + micro * 6;
        rough = 0.56 + (dripDark < 0 ? 0.16 : 0) + rustSpeck * 0.2 + (1 - fine) * 0.1;
        metal = rustSpeck ? 0.48 : 0.78;
        h = 0.5 + streak * 0.22 + (fine - 0.5) * 0.2;
      } else if (row === 1 && col === 2) {
        // scarredSteel: brushed machined steel jaws, hydraulic piston & hardware bolts
        const burn = blotch < 0.26 ? -22 : 0;
        const brush = (hash2d(Math.floor(lx / 10), ly) - 0.5) * 20;
        r = 96 + burn + brush + streak * 22 + micro * 7;
        g = 100 + burn + brush + streak * 22 + micro * 7;
        b = 106 + burn + brush + streak * 24 + micro * 7;
        rough = 0.36 + (burn < 0 ? 0.22 : 0) + (1 - fine) * 0.14;
        metal = burn < 0 ? 0.58 : 0.86;
        h = 0.5 + streak * 0.26 + (fine - 0.5) * 0.16;
      } else if (row === 1 && col === 3) {
        // rustedIron: flaky corroded iron oxide & pitted slag scale
        const flake = fine > 0.54 ? 0.26 : -0.16;
        r = 102 * (0.62 + blotch * 0.66) + micro * 14;
        g = 42 * (0.54 + blotch * 0.6) + micro * 8;
        b = 24 * (0.54 + blotch * 0.5) + micro * 6;
        rough = 0.82 + (1 - fine) * 0.12;
        metal = 0.28 + (flake > 0 ? 0.14 : 0);
        h = 0.5 + flake + blotch * 0.24;
      } else if (row === 2 && col === 0) {
        // braidedCable: woven diagonal steel mesh over oil-soaked conduit
        const d1 = Math.sin((lx + ly) * 0.62);
        const d2 = Math.sin((lx - ly) * 0.62);
        const weave = Math.max(d1, d2) > 0.25 ? 1 : 0;
        const oil = blotch < 0.45 ? -10 : 0;
        r = 34 + weave * 36 + oil + micro * 5;
        g = 36 + weave * 38 + oil + micro * 5;
        b = 41 + weave * 42 + oil + micro * 5;
        rough = weave ? 0.48 : 0.74;
        metal = weave ? 0.78 : 0.32;
        h = 0.4 + weave * 0.46;
      } else if (row === 2 && col === 1) {
        // oxidizedCopper: tarnished copper/brass fittings & lamp collars with verdigris pits
        const verdigris = blotch > 0.68 ? (blotch - 0.68) * 2.4 : 0;
        r = 128 * (1 - verdigris * 0.45) + verdigris * 50 + (fine - 0.5) * 18 + streak * 14;
        g = 72 * (1 - verdigris * 0.2) + verdigris * 94 + (fine - 0.5) * 14 + streak * 10;
        b = 40 * (1 - verdigris * 0.2) + verdigris * 74 + (fine - 0.5) * 12;
        rough = 0.46 + verdigris * 0.32 + (1 - fine) * 0.12;
        metal = 0.78 - verdigris * 0.42;
        h = 0.5 + streak * 0.18 + (fine - 0.5) * 0.18;
      } else if (row === 2 && col === 2) {
        // crateOlive: battered slate-olive quartermaster enamel with edge chipping & grime drips
        const chip = blotch < 0.27 || streak > 0;
        if (chip) {
          r = 56 + micro * 8;
          g = 59 + micro * 8;
          b = 64 + micro * 8;
          rough = 0.52;
          metal = 0.74;
          h = 0.38 + micro * 0.08;
        } else {
          const dripDark = drip < 0.34 ? -12 : 0;
          const wear = (blotch - 0.5) * 18 + micro * 7;
          r = 46 + dripDark + wear;
          g = 54 + dripDark + wear;
          b = 46 + dripDark + wear;
          rough = 0.72 + (1 - fine) * 0.12;
          metal = 0.24;
          h = 0.54 + (fine - 0.5) * 0.12;
        }
      } else if (row === 2 && col === 3) {
        // hazardTrim: weathered, chipped diagonal black-and-ochre industrial hazard stripes
        const stripe = Math.floor((qx + qy) * 5.0) % 2 === 0;
        const chipped = blotch < 0.32 || (streak > 0 && fine < 0.5);
        if (chipped) {
          r = 52 + micro * 8;
          g = 55 + micro * 8;
          b = 60 + micro * 8;
          rough = 0.54;
          metal = 0.76;
          h = 0.38 + micro * 0.08;
        } else if (stripe) {
          const wear = (blotch - 0.5) * 24 + micro * 8;
          r = 156 + wear;
          g = 104 + wear * 0.7;
          b = 34 + wear * 0.3;
          rough = 0.7 + (1 - fine) * 0.12;
          metal = 0.18;
          h = 0.56 + (fine - 0.5) * 0.12;
        } else {
          r = 22 + micro * 6;
          g = 23 + micro * 6;
          b = 26 + micro * 6;
          rough = 0.78;
          metal = 0.2;
          h = 0.52 + (fine - 0.5) * 0.1;
        }
      } else if (row === 3 && col === 0) {
        // patchBayFace: dark anodized patch panel with etched jack sockets & hairline meter ticks
        const gx = (lx % 16) - 8;
        const gy = (ly % 16) - 8;
        const isJack = gx * gx + gy * gy < 12;
        const isRing = !isJack && gx * gx + gy * gy < 20;
        const tick = ly % 16 === 2 && lx % 4 === 0;
        if (isJack) {
          r = 10 + micro * 4;
          g = 11 + micro * 4;
          b = 13 + micro * 4;
          rough = 0.9;
          metal = 0.1;
          h = 0.22;
        } else if (isRing) {
          r = 88 + micro * 6;
          g = 90 + micro * 6;
          b = 94 + micro * 6;
          rough = 0.42;
          metal = 0.82;
          h = 0.64;
        } else {
          r = 30 + (tick ? 32 : 0) + (blotch - 0.5) * 10 + micro * 5;
          g = 32 + (tick ? 34 : 0) + (blotch - 0.5) * 10 + micro * 5;
          b = 36 + (tick ? 36 : 0) + (blotch - 0.5) * 10 + micro * 5;
          rough = 0.64;
          metal = 0.58;
          h = 0.5 + (tick ? 0.06 : 0);
        }
      } else if (row === 3 && col === 1) {
        // stencilPlate: riveted dark plate with faded chalk-white stencil border & serial bars
        const border = qx < 0.09 || qx > 0.91 || qy < 0.09 || qy > 0.91;
        const stencilBar =
          (qy > 0.28 && qy < 0.38 && qx > 0.2 && qx < 0.78 && Math.floor(qx * 16) % 3 !== 0) ||
          (qy > 0.56 && qy < 0.68 && qx > 0.2 && qx < 0.62 && Math.floor(qx * 12) % 2 === 0);
        const worn = blotch < 0.32;
        const chalk = (border || stencilBar) && !worn ? 95 : 0;
        r = 40 + chalk + (blotch - 0.5) * 12 + micro * 6;
        g = 43 + chalk + (blotch - 0.5) * 12 + micro * 6;
        b = 46 + chalk + (blotch - 0.5) * 12 + micro * 6;
        rough = chalk > 0 ? 0.82 : 0.58;
        metal = chalk > 0 ? 0.14 : 0.72;
        h = border ? 0.6 : 0.48 + micro * 0.08;
      } else {
        // Pinpoint hooded status diodes / warm task lamp filament inside dark iron shroud
        const dx = qx - 0.5;
        const dy = qy - 0.5;
        const d2 = dx * dx + dy * dy;
        const core = Math.exp(-d2 / 0.14);
        rough = 0.28;
        metal = 0.14;
        h = 0.5 + core * 0.14;

        if (col === 2) {
          // diodeAmber
          r = 48 + core * 195;
          g = 30 + core * 128;
          b = 12 + core * 28;
          er = 40 + core * 190;
          eg = 22 + core * 114;
          eb = 4 + core * 24;
        } else {
          // diodeCrimson
          r = 44 + core * 196;
          g = 12 + core * 22;
          b = 14 + core * 34;
          er = 36 + core * 194;
          eg = 4 + core * 18;
          eb = 6 + core * 32;
        }
      }

      baseBuf[idx] = clampByte(r);
      baseBuf[idx + 1] = clampByte(g);
      baseBuf[idx + 2] = clampByte(b);
      baseBuf[idx + 3] = 255;

      mrBuf[idx] = 255;
      mrBuf[idx + 1] = clampByte(Math.min(0.98, Math.max(0.16, rough)) * 255);
      mrBuf[idx + 2] = clampByte(Math.min(0.95, Math.max(0.0, metal)) * 255);
      mrBuf[idx + 3] = 255;

      emBuf[idx] = clampByte(er);
      emBuf[idx + 1] = clampByte(eg);
      emBuf[idx + 2] = clampByte(eb);
      emBuf[idx + 3] = 255;

      heightField[y * S + x] = h;
    }
  }

  // Derive tangent-space OpenGL normal map from procedural heightfield (flat at cell borders)
  const normBuf = Buffer.alloc(S * S * 4);
  const strength = 2.0;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = (y * S + x) * 4;
      const cx = x % cell;
      const cy = y % cell;
      if (cx === 0 || cx === cell - 1 || cy === 0 || cy === cell - 1) {
        normBuf[idx] = 128;
        normBuf[idx + 1] = 128;
        normBuf[idx + 2] = 255;
        normBuf[idx + 3] = 255;
        continue;
      }
      const dx = (heightField[y * S + (x + 1)] - heightField[y * S + (x - 1)]) * strength;
      const dy = (heightField[(y + 1) * S + x] - heightField[(y - 1) * S + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      normBuf[idx] = clampByte((nx * invLen * 0.5 + 0.5) * 255);
      normBuf[idx + 1] = clampByte((ny * invLen * 0.5 + 0.5) * 255);
      normBuf[idx + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
      normBuf[idx + 3] = 255;
    }
  }

  const mkPng = (buf) =>
    sharp(buf, { raw: { width: S, height: S, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    baseColorPng: await mkPng(baseBuf),
    mrPng: await mkPng(mrBuf),
    normalPng: await mkPng(normBuf),
    emissivePng: await mkPng(emBuf),
  };
}

// ---------------------------------------------------------------------------
// Hard-Surface Geometry Builder (UV-packed into single atlas material)
// ---------------------------------------------------------------------------
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();

function composeTransform(xform) {
  const p = xform?.p ?? [0, 0, 0];
  const r = xform?.r ?? [0, 0, 0];
  const s = xform?.s ?? [1, 1, 1];
  _pos.set(p[0], p[1], p[2]);
  _euler.set(r[0], r[1], r[2]);
  _quat.setFromEuler(_euler);
  _scale.set(s[0], s[1], s[2]);
  return _mat4.compose(_pos, _quat, _scale);
}

function normalizeGeo(raw, spec) {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2).fill(0.5), 2));
  }
  remapUvToCell(g, spec.col, spec.row, 4, 4, 0.08);
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

class GritStationForge {
  constructor(id) {
    this.id = id;
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, subMatKey, rawGeo, xform) {
    const spec = SUB_MATERIALS[subMatKey];
    if (!spec) throw new Error(`Unknown sub-material key: ${subMatKey}`);

    const g = normalizeGeo(rawGeo, spec);
    if (xform) {
      g.applyMatrix4(composeTransform(xform));
      const s = xform.s ?? [1, 1, 1];
      if (s[0] * s[1] * s[2] < 0) {
        const pos = g.attributes.position;
        const nor = g.attributes.normal;
        const uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i += 3) {
          for (const attr of [pos, nor, uv]) {
            for (let k = 0; k < attr.itemSize; k++) {
              const a = attr.array[(i + 1) * attr.itemSize + k];
              attr.array[(i + 1) * attr.itemSize + k] = attr.array[(i + 2) * attr.itemSize + k];
              attr.array[(i + 2) * attr.itemSize + k] = a;
            }
          }
        }
        g.computeVertexNormals();
      }
    }
    if (g !== rawGeo) rawGeo.dispose();

    const key = `${part}::${spec.mat}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { part, mat: spec.mat, geos: [] };
      this.buckets.set(key, bucket);
    }
    bucket.geos.push(g);
    return this;
  }

  box(part, mat, w, h, d, xform) {
    return this.add(part, mat, new THREE.BoxGeometry(w, h, d), xform);
  }

  chamferBox(part, mat, w, h, d, bevel = 0.02, xform) {
    const bw = Math.max(0.004, w / 2 - bevel);
    const bh = Math.max(0.004, h / 2 - bevel);
    const bd = Math.max(0.004, d - bevel * 2);
    const shape = new THREE.Shape([
      new THREE.Vector2(-bw, -bh),
      new THREE.Vector2(bw, -bh),
      new THREE.Vector2(bw, bh),
      new THREE.Vector2(-bw, bh),
    ]);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: bd,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 1,
    });
    g.translate(0, 0, -bd / 2);
    return this.add(part, mat, g, xform);
  }

  cyl(part, mat, rTop, rBot, h, seg = 8, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  cone(part, mat, r, h, seg = 8, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 10, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg), xform);
  }

  extrude(part, mat, pts, depth, bevel = 0, xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 2,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 8, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  strut(part, mat, a, b, r, seg = 6, openEnded = true) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    if (len < 1e-5) return this;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1, openEnded);
    g.applyQuaternion(q);
    g.translate(mid.x, mid.y, mid.z);
    return this.add(part, mat, g);
  }

  hoodedDiode(part, diodeMat, pos, rot = [0, 0, 0]) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
    const offset = (v) => {
      const vec = new THREE.Vector3(...v).applyQuaternion(q);
      return [pos[0] + vec.x, pos[1] + vec.y, pos[2] + vec.z];
    };
    this.box(`${part}_hood`, 'darkIron', 0.065, 0.048, 0.065, { p: pos, r: rot });
    this.box(`${part}_visor`, 'voidSoot', 0.072, 0.015, 0.055, { p: offset([0, 0.022, 0.024]), r: rot });
    this.cyl(`${part}_bulb`, diodeMat, 0.014, 0.014, 0.018, 6, {
      p: offset([0, -0.002, 0.032]),
      r: [rot[0] + Math.PI / 2, rot[1], rot[2]],
    });
    return this;
  }

  gooseneckLamp(part, basePos, archPts, headPos, headRot, bulbMat = 'diodeAmber') {
    this.cyl(`${part}_mount`, 'oxidizedCopper', 0.036, 0.042, 0.045, 8, { p: basePos });
    this.tube(`${part}_neck`, 'darkIron', archPts, 0.015, 8, 5);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...headRot));
    const offset = (v) => {
      const vec = new THREE.Vector3(...v).applyQuaternion(q);
      return [headPos[0] + vec.x, headPos[1] + vec.y, headPos[2] + vec.z];
    };
    // Copper socket collar + deep dark-iron rectangular/flared shade + recessed amber bulb
    this.cyl(`${part}_socket`, 'oxidizedCopper', 0.026, 0.032, 0.05, 8, {
      p: offset([0, 0.055, 0]),
      r: headRot,
    });
    this.cyl(`${part}_shade`, 'darkIron', 0.042, 0.115, 0.11, 8, { p: headPos, r: headRot });
    this.cyl(`${part}_shade_liner`, 'voidSoot', 0.036, 0.105, 0.03, 8, {
      p: offset([0, -0.038, 0]),
      r: headRot,
    });
    this.cyl(`${part}_bulb`, bulbMat, 0.034, 0.026, 0.028, 8, {
      p: offset([0, -0.026, 0]),
      r: headRot,
    });
    return this;
  }

  /** Center X and Z at 0, place lowest point strictly on ground minY = 0. */
  groundCenter() {
    const box = new THREE.Box3();
    for (const bucket of this.buckets.values()) {
      for (const g of bucket.geos) {
        g.computeBoundingBox();
        if (g.boundingBox) box.union(g.boundingBox);
      }
    }
    if (box.isEmpty()) return;
    const center = new THREE.Vector3();
    box.getCenter(center);
    const dx = -center.x;
    const dy = -box.min.y;
    const dz = -center.z;
    for (const bucket of this.buckets.values()) {
      for (const g of bucket.geos) {
        g.translate(dx, dy, dz);
      }
    }
  }

  buildScene() {
    const scene = new THREE.Scene();
    scene.name = this.id;
    const root = new THREE.Group();
    root.name = this.id;
    scene.add(root);

    const mat = new THREE.MeshStandardMaterial({
      name: 'grit_station_atlas',
      color: 0xffffff,
      roughness: 1.0,
      metalness: 1.0,
    });

    let totalTris = 0;
    for (const { part, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      totalTris += Math.round(geo.attributes.position.count / 3);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = part;
      root.add(mesh);
    }

    return { scene, totalTris, matCount: 1 };
  }
}

// ---------------------------------------------------------------------------
// 1. grit_station_workbench — Heavy steel weapon-calibration bench
// ---------------------------------------------------------------------------
function buildGritStationWorkbench() {
  const f = new GritStationForge('grit_station_workbench');

  // Four bolted concrete leveling plinths + steel footplates (minY = 0)
  for (const lx of [-0.9, 0.9]) {
    for (const lz of [-0.36, 0.36]) {
      f.box('concrete_foot_pad', 'castConcrete', 0.22, 0.08, 0.22, { p: [lx, 0.04, lz] });
      f.box('leg_shoe_plate', 'darkIron', 0.16, 0.03, 0.16, { p: [lx, 0.095, lz] });
      f.cyl('anchor_bolt', 'scarredSteel', 0.014, 0.014, 0.035, 6, { p: [lx * 0.94, 0.115, lz * 0.88] });
      f.box('bench_leg', 'darkIron', 0.09, 0.74, 0.09, { p: [lx, 0.48, lz] });
    }
  }

  // Lower welded steel stretchers, cross-braces & slatted storage shelf (y = 0.24)
  f.box('lower_stretcher_l', 'oxidizedSteel', 0.06, 0.06, 0.74, { p: [-0.9, 0.24, 0] });
  f.box('lower_stretcher_r', 'oxidizedSteel', 0.06, 0.06, 0.74, { p: [0.9, 0.24, 0] });
  f.box('lower_stretcher_back', 'darkIron', 1.84, 0.07, 0.06, { p: [0, 0.24, -0.36] });
  f.box('lower_stretcher_front', 'darkIron', 1.84, 0.06, 0.06, { p: [0, 0.24, 0.36] });
  for (let i = 0; i < 4; i++) {
    f.box('shelf_slat', 'oxidizedSteel', 1.72, 0.025, 0.13, { p: [0, 0.275, -0.24 + i * 0.16] });
  }
  // Undershelf parts crate + coiled test cable
  f.chamferBox('underbench_crate', 'crateOlive', 0.46, 0.2, 0.34, 0.015, { p: [-0.48, 0.38, 0] });
  f.box('underbench_crate_lid', 'darkIron', 0.48, 0.03, 0.36, { p: [-0.48, 0.48, 0] });
  f.torus('underbench_cable_coil', 'darkRubber', 0.14, 0.024, 5, 10, {
    p: [0.36, 0.31, 0.02],
    r: [Math.PI / 2, 0, 0],
  });

  // Heavy bolted steel apron + chamfered two-plate calibration tabletop (y = 0.84..0.93)
  f.box('bench_apron', 'darkIron', 1.94, 0.1, 0.82, { p: [0, 0.81, 0] });
  f.box('bench_hazard_lip', 'hazardTrim', 1.86, 0.065, 0.03, { p: [0, 0.81, 0.415] });
  f.chamferBox('bench_plate_left', 'oxidizedSteel', 0.98, 0.07, 0.88, 0.015, { p: [-0.5, 0.895, 0] });
  f.chamferBox('bench_plate_right', 'oxidizedSteel', 0.98, 0.07, 0.88, 0.015, { p: [0.5, 0.895, 0] });
  f.box('bench_center_seam', 'darkIron', 0.04, 0.074, 0.88, { p: [0, 0.895, 0] });
  f.box('bench_front_rub_bar', 'scarredSteel', 1.98, 0.025, 0.035, { p: [0, 0.915, 0.435] });

  // Tabletop corner hold-down hex bolts
  for (const bx of [-0.92, -0.08, 0.08, 0.92]) {
    for (const bz of [-0.36, 0.36]) {
      f.cyl('table_bolt', 'scarredSteel', 0.016, 0.016, 0.02, 6, { p: [bx, 0.935, bz] });
    }
  }

  // Weapon calibration cradle & rubber-lined V-blocks (left-center)
  f.box('calibration_rail', 'darkIron', 0.88, 0.035, 0.24, { p: [-0.34, 0.945, 0.04] });
  f.box('calibration_ruler', 'patchBayFace', 0.78, 0.012, 0.08, { p: [-0.34, 0.965, 0.12] });
  for (const cx of [-0.62, -0.08]) {
    f.box('cradle_stanchion', 'darkIron', 0.07, 0.14, 0.18, { p: [cx, 1.02, 0.02] });
    f.box('cradle_pad', 'darkRubber', 0.075, 0.04, 0.12, { p: [cx, 1.09, 0.02] });
    f.box('cradle_clamp_jaw', 'scarredSteel', 0.04, 0.09, 0.05, { p: [cx, 1.11, -0.05] });
    f.cyl('cradle_knob', 'oxidizedCopper', 0.022, 0.022, 0.04, 6, { p: [cx, 1.11, -0.09], r: ALONG_Z });
  }

  // Heavy cast-iron bench vise mounted at front-right (x = 0.68, z = 0.34)
  f.cyl('vise_swivel_base', 'darkIron', 0.12, 0.13, 0.04, 8, { p: [0.68, 0.95, 0.32] });
  f.box('vise_fixed_body', 'darkIron', 0.16, 0.14, 0.18, { p: [0.68, 1.03, 0.28] });
  f.box('vise_anvil_horn', 'rustedIron', 0.12, 0.05, 0.1, { p: [0.68, 1.06, 0.18] });
  f.box('vise_moving_jaw', 'oxidizedSteel', 0.16, 0.12, 0.09, { p: [0.68, 1.05, 0.43] });
  f.box('vise_jaw_face_a', 'scarredSteel', 0.165, 0.045, 0.02, { p: [0.68, 1.1, 0.36] });
  f.box('vise_jaw_face_b', 'scarredSteel', 0.165, 0.045, 0.02, { p: [0.68, 1.1, 0.395] });
  f.cyl('vise_slide_bar', 'scarredSteel', 0.022, 0.022, 0.22, 6, { p: [0.68, 1.01, 0.39], r: ALONG_Z });
  f.cyl('vise_lead_screw', 'rustedIron', 0.02, 0.02, 0.1, 6, { p: [0.68, 1.05, 0.49], r: ALONG_Z });
  f.cyl('vise_handle_bar', 'scarredSteel', 0.012, 0.012, 0.26, 6, { p: [0.68, 1.05, 0.525], r: [0.4, 0, 0] });

  // Rear gantry uprights, analog test-meter box & hanging cable rack
  for (const gx of [-0.88, 0.88]) {
    f.box('gantry_post', 'darkIron', 0.08, 0.78, 0.08, { p: [gx, 1.32, -0.37] });
  }
  f.box('gantry_crossbar', 'oxidizedSteel', 1.84, 0.12, 0.08, { p: [0, 1.64, -0.37] });
  f.box('gantry_back_rail', 'patchBayFace', 1.68, 0.16, 0.04, { p: [0, 1.24, -0.37] });

  // Calibration gauge box & stencil plate on rear rail
  f.chamferBox('calib_gauge_box', 'darkIron', 0.44, 0.22, 0.18, 0.012, { p: [0.42, 1.48, -0.32] });
  f.box('calib_gauge_face', 'patchBayFace', 0.36, 0.14, 0.02, { p: [0.42, 1.48, -0.225] });
  f.box('calib_stencil_plate', 'stencilPlate', 0.36, 0.14, 0.02, { p: [-0.36, 1.64, -0.32] });
  f.hoodedDiode('calib_diode_amber', 'diodeAmber', [0.54, 1.63, -0.28]);
  f.hoodedDiode('calib_diode_crimson', 'diodeCrimson', [0.64, 1.63, -0.28]);

  // Right-side cable rack bracket + 3 looped analog patch/power cables
  f.box('cable_rack_arm', 'oxidizedSteel', 0.14, 0.04, 0.32, { p: [1.0, 0.86, -0.14] });
  for (let i = 0; i < 3; i++) {
    const cz = -0.24 + i * 0.1;
    f.cyl('cable_rack_peg', 'scarredSteel', 0.012, 0.012, 0.06, 6, { p: [1.04, 0.89, cz] });
    f.tube(
      `rack_cable_${i}`,
      i === 1 ? 'braidedCable' : 'darkRubber',
      [
        [1.02, 0.88, cz],
        [1.08, 0.62, cz + 0.03],
        [1.04, 0.42, cz - 0.02],
        [0.98, 0.64, cz + 0.01],
        [1.02, 0.88, cz],
      ],
      0.015,
      10,
      5,
      true,
    );
  }

  // Hooded amber gooseneck task lamp arching over left-center calibration cradle
  f.gooseneckLamp(
    'bench_task_lamp',
    [-0.78, 1.72, -0.35],
    [
      [-0.78, 1.74, -0.35],
      [-0.74, 1.88, -0.2],
      [-0.56, 1.76, -0.02],
      [-0.42, 1.56, 0.08],
    ],
    [-0.42, 1.51, 0.1],
    [0.24, 0, -0.18],
    'diodeAmber',
  );

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_station_telemetry_rack — Dual-bay brutalist telemetry/patch-bay console
// ---------------------------------------------------------------------------
function buildGritStationTelemetryRack() {
  const f = new GritStationForge('grit_station_telemetry_rack');

  // Stepped brutalist concrete plinth + iron bumper corners (minY = 0)
  f.chamferBox('console_concrete_plinth', 'castConcrete', 2.16, 0.16, 1.06, 0.025, { p: [0, 0.08, 0] });
  f.box('plinth_hazard_front', 'hazardTrim', 1.96, 0.06, 0.03, { p: [0, 0.1, 0.525] });

  // Left and right heavy iron cabinet bays + center cable raceway spine
  for (const bx of [-0.54, 0.54]) {
    f.chamferBox('bay_lower_body', 'darkIron', 0.92, 0.66, 0.86, 0.02, { p: [bx, 0.49, -0.04] });
    f.box('bay_side_cheek', 'oxidizedSteel', 0.05, 1.48, 0.8, {
      p: [bx + (bx < 0 ? -0.46 : 0.46), 0.9, -0.06],
    });
    // Recessed front patch-bay & louver face
    f.box('bay_front_patch', 'patchBayFace', 0.78, 0.42, 0.03, { p: [bx, 0.46, 0.39] });
    // Heavy angled control desk apron facing operator (+Z)
    f.chamferBox('control_desk_apron', 'oxidizedSteel', 0.92, 0.14, 0.42, 0.015, {
      p: [bx, 0.83, 0.28],
      r: [0.34, 0, 0],
    });
    f.box('control_desk_panel', 'patchBayFace', 0.8, 0.03, 0.3, {
      p: [bx, 0.885, 0.285],
      r: [0.34, 0, 0],
    });
    // Tactile rotary knobs & toggle switches on angled desk
    for (let k = 0; k < 4; k++) {
      const kx = bx - 0.26 + k * 0.17;
      f.cyl('rotary_knob', 'scarredSteel', 0.024, 0.026, 0.028, 8, {
        p: [kx, 0.89, 0.34],
        r: [0.34, 0, 0],
      });
      f.cyl('rotary_knob_rear', 'oxidizedCopper', 0.018, 0.02, 0.024, 6, {
        p: [kx + 0.04, 0.925, 0.24],
        r: [0.34, 0, 0],
      });
    }
  }

  // Central steel bridge & cable raceway column
  f.box('center_spine', 'darkIron', 0.18, 1.38, 0.74, { p: [0, 0.85, -0.1] });
  f.box('center_patch_strip', 'patchBayFace', 0.14, 0.62, 0.04, { p: [0, 1.12, 0.27] });
  f.box('center_stencil_plate', 'stencilPlate', 0.32, 0.14, 0.04, { p: [0, 0.56, 0.37] });

  // Dual upper hooded anti-glare CRT monitors (angled cleanly toward operator, zero glowing sci-fi holos)
  for (const mx of [-0.54, 0.54]) {
    const mRot = [-0.14, mx < 0 ? 0.12 : -0.12, 0];
    f.chamferBox('monitor_chassis', 'darkIron', 0.86, 0.6, 0.54, 0.02, {
      p: [mx, 1.24, -0.08],
      r: mRot,
    });
    // Anti-glare hood visor protruding around screen
    f.box('monitor_hood_top', 'oxidizedSteel', 0.82, 0.045, 0.18, {
      p: [mx, 1.52, 0.22],
      r: mRot,
    });
    f.box('monitor_hood_left', 'darkIron', 0.045, 0.5, 0.14, {
      p: [mx - 0.39, 1.26, 0.21],
      r: mRot,
    });
    f.box('monitor_hood_right', 'darkIron', 0.045, 0.5, 0.14, {
      p: [mx + 0.39, 1.26, 0.21],
      r: mRot,
    });
    // Dark recessed anti-glare screen face
    f.box('monitor_screen', 'darkAntiGlareScreen', 0.72, 0.44, 0.025, {
      p: [mx, 1.26, 0.18],
      r: mRot,
    });
    // Top oscilloscope/meter header box
    f.box('upper_header_pod', 'darkIron', 0.66, 0.18, 0.38, { p: [mx, 1.62, -0.16] });
    f.box('upper_meter_face', 'patchBayFace', 0.54, 0.1, 0.025, { p: [mx, 1.62, 0.035] });
  }

  // Hooded pinpoint status diodes across upper bay headers
  f.hoodedDiode('telemetry_diode_a', 'diodeAmber', [-0.76, 1.63, 0.06]);
  f.hoodedDiode('telemetry_diode_b', 'diodeCrimson', [-0.66, 1.63, 0.06]);
  f.hoodedDiode('telemetry_diode_c', 'diodeAmber', [0.76, 1.63, 0.06]);

  // Bundled drooping analog rubber patch cables bridging bays & lower patch rack
  const cableSpecs = [
    {
      mat: 'darkRubber',
      r: 0.017,
      pts: [
        [-0.78, 0.54, 0.41],
        [-0.64, 0.3, 0.49],
        [-0.38, 0.28, 0.48],
        [-0.26, 0.5, 0.41],
      ],
    },
    {
      mat: 'braidedCable',
      r: 0.018,
      pts: [
        [-0.42, 0.56, 0.41],
        [-0.18, 0.32, 0.51],
        [0.14, 0.34, 0.5],
        [0.36, 0.52, 0.41],
      ],
    },
    {
      mat: 'darkRubber',
      r: 0.016,
      pts: [
        [0.24, 0.54, 0.41],
        [0.44, 0.29, 0.49],
        [0.68, 0.31, 0.48],
        [0.8, 0.5, 0.41],
      ],
    },
    {
      mat: 'darkRubber',
      r: 0.016,
      pts: [
        [-0.04, 1.32, 0.29],
        [-0.08, 1.06, 0.38],
        [-0.02, 0.88, 0.39],
        [0.04, 1.04, 0.3],
      ],
    },
    {
      mat: 'braidedCable',
      r: 0.018,
      pts: [
        [0.05, 1.36, 0.29],
        [0.1, 1.12, 0.36],
        [0.06, 0.88, 0.38],
        [0.01, 0.72, 0.36],
      ],
    },
  ];
  cableSpecs.forEach((c, idx) => {
    f.tube(`patch_cable_${idx}`, c.mat, c.pts, c.r, 9, 5);
  });

  // Cable tie-down clamps on center spine
  f.box('cable_clamp', 'scarredSteel', 0.16, 0.035, 0.045, { p: [0, 1.24, 0.295] });
  f.box('cable_clamp_low', 'scarredSteel', 0.16, 0.035, 0.045, { p: [0, 0.92, 0.295] });

  // Dual gooseneck work lamps illuminating the angled desk (ref-15 signature)
  f.gooseneckLamp(
    'telemetry_lamp_l',
    [-0.14, 1.54, 0.04],
    [
      [-0.14, 1.56, 0.04],
      [-0.22, 1.66, 0.16],
      [-0.36, 1.48, 0.32],
      [-0.44, 1.32, 0.34],
    ],
    [-0.44, 1.26, 0.34],
    [0.28, 0, 0.16],
    'diodeAmber',
  );
  f.gooseneckLamp(
    'telemetry_lamp_r',
    [0.14, 1.54, 0.04],
    [
      [0.14, 1.56, 0.04],
      [0.22, 1.66, 0.16],
      [0.36, 1.48, 0.32],
      [0.44, 1.32, 0.34],
    ],
    [0.44, 1.26, 0.34],
    [0.28, 0, -0.16],
    'diodeAmber',
  );

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_station_salvage_press — Industrial hydraulic scrap-salvage press
// ---------------------------------------------------------------------------
function buildGritStationSalvagePress() {
  const f = new GritStationForge('grit_station_salvage_press');

  // Heavy brutalist concrete vibration pad + anchor shoes (minY = 0)
  f.chamferBox('press_concrete_pad', 'castConcrete', 1.84, 0.18, 1.34, 0.03, { p: [0, 0.09, 0] });
  f.box('pad_hazard_front', 'hazardTrim', 1.62, 0.07, 0.03, { p: [0, 0.1, 0.665] });

  // Heavy anvil bed / crushing chamber base (y = 0.18..0.76)
  f.chamferBox('anvil_base', 'darkIron', 1.46, 0.56, 0.96, 0.025, { p: [0, 0.46, -0.06] });
  f.box('anvil_die_block', 'scarredSteel', 0.88, 0.12, 0.68, { p: [0, 0.78, -0.04] });
  f.box('crushing_cavity_shadow', 'voidSoot', 0.76, 0.04, 0.56, { p: [0, 0.84, -0.04] });
  // Crushed rusted scrap block sitting on die bed
  f.box('scrap_bale_a', 'rustedIron', 0.38, 0.11, 0.34, { p: [-0.06, 0.89, -0.04], r: [0.04, 0.18, -0.03] });
  f.box('scrap_bale_b', 'oxidizedCopper', 0.24, 0.08, 0.22, {
    p: [0.16, 0.88, 0.04],
    r: [-0.06, -0.25, 0.05],
  });

  // Twin oxidized steel H-frame columns + gussets + crown crosshead (y = 0.18..2.14)
  for (const cx of [-0.62, 0.62]) {
    f.box('press_column', 'oxidizedSteel', 0.24, 1.94, 0.46, { p: [cx, 1.15, -0.06] });
    f.box('column_flange_front', 'darkIron', 0.28, 1.94, 0.07, { p: [cx, 1.15, 0.18] });
    f.box('column_flange_back', 'darkIron', 0.28, 1.94, 0.07, { p: [cx, 1.15, -0.3] });
    f.box('column_foot_shoe', 'darkIron', 0.34, 0.14, 0.58, { p: [cx, 0.25, -0.06] });
    for (const bz of [-0.28, 0.16]) {
      f.cyl('foot_anchor_bolt', 'scarredSteel', 0.022, 0.022, 0.05, 6, { p: [cx, 0.34, bz] });
    }
  }

  // Heavy crown crosshead beam & welded gusset ribs
  f.chamferBox('press_crown_beam', 'oxidizedSteel', 1.62, 0.32, 0.64, 0.025, { p: [0, 2.02, -0.06] });
  f.box('crown_hazard_strip', 'hazardTrim', 1.44, 0.085, 0.03, { p: [0, 2.02, 0.265] });
  f.box('crown_stencil', 'stencilPlate', 0.48, 0.14, 0.03, { p: [-0.36, 2.02, 0.265] });

  // Top hydraulic cylinder, piston ram & upper crushing platen
  f.cyl('hydraulic_cap_flange', 'darkIron', 0.24, 0.24, 0.08, 10, { p: [0, 2.21, -0.06] });
  f.cyl('hydraulic_cylinder', 'darkIron', 0.19, 0.19, 0.52, 10, { p: [0, 1.92, -0.06] });
  f.cyl('hydraulic_gland_nut', 'oxidizedCopper', 0.14, 0.15, 0.08, 8, { p: [0, 1.65, -0.06] });
  f.cyl('hydraulic_piston_rod', 'scarredSteel', 0.085, 0.085, 0.44, 10, { p: [0, 1.42, -0.06] });
  f.chamferBox('upper_ram_platen', 'darkIron', 0.92, 0.16, 0.62, 0.02, { p: [0, 1.18, -0.05] });
  f.box('ram_hazard_skirt', 'hazardTrim', 0.86, 0.07, 0.03, { p: [0, 1.18, 0.265] });
  f.box('ram_wear_plate', 'scarredSteel', 0.82, 0.04, 0.54, { p: [0, 1.09, -0.05] });

  // Front iron hopper feed chute with flared wings & hazard rim (+Z side)
  f.box('hopper_floor_ramp', 'rustedIron', 0.78, 0.05, 0.56, { p: [0, 0.84, 0.42], r: [0.36, 0, 0] });
  f.box('hopper_wall_l', 'darkIron', 0.05, 0.36, 0.52, { p: [-0.41, 0.98, 0.42], r: [0.22, -0.14, 0] });
  f.box('hopper_wall_r', 'darkIron', 0.05, 0.36, 0.52, { p: [0.41, 0.98, 0.42], r: [0.22, 0.14, 0] });
  f.box('hopper_front_lip', 'oxidizedSteel', 0.92, 0.12, 0.06, { p: [0, 0.78, 0.66], r: [-0.25, 0, 0] });
  f.box('hopper_hazard_lip', 'hazardTrim', 0.86, 0.065, 0.03, { p: [0, 0.79, 0.69], r: [-0.25, 0, 0] });

  // Side hydraulic pump unit, valve lever, analog gauge & braided pressure hoses (-X flank)
  f.chamferBox('pump_motor_housing', 'crateOlive', 0.34, 0.48, 0.52, 0.02, { p: [-0.76, 0.44, -0.06] });
  f.cyl('pump_reservoir_drum', 'darkIron', 0.13, 0.13, 0.36, 8, { p: [-0.78, 0.84, -0.14] });
  f.box('valve_control_box', 'darkIron', 0.16, 0.22, 0.2, { p: [-0.78, 1.06, 0.12] });
  f.cyl('pressure_gauge_bezel', 'oxidizedCopper', 0.065, 0.065, 0.04, 8, {
    p: [-0.78, 1.12, 0.23],
    r: ALONG_Z,
  });
  f.cyl('pressure_gauge_face', 'stencilPlate', 0.052, 0.052, 0.02, 8, {
    p: [-0.78, 1.12, 0.245],
    r: ALONG_Z,
  });
  f.strut('valve_lever_arm', 'scarredSteel', [-0.78, 1.02, 0.21], [-0.88, 1.24, 0.34], 0.014, 6);
  f.cyl('valve_lever_grip', 'darkRubber', 0.022, 0.022, 0.09, 6, {
    p: [-0.89, 1.26, 0.35],
    r: [0.45, 0, 0.3],
  });

  // Braided hydraulic lines feeding upper cylinder
  f.tube(
    'hydraulic_hose_a',
    'braidedCable',
    [
      [-0.78, 1.02, -0.12],
      [-0.86, 1.48, -0.16],
      [-0.64, 1.98, -0.14],
      [-0.18, 2.08, -0.06],
    ],
    0.022,
    10,
    5,
  );
  f.tube(
    'hydraulic_hose_b',
    'darkRubber',
    [
      [-0.72, 0.96, 0.04],
      [-0.84, 1.38, 0.1],
      [-0.58, 1.82, 0.08],
      [-0.18, 1.86, -0.02],
    ],
    0.018,
    10,
    5,
  );

  // Hooded warning diodes on upper crown
  f.hoodedDiode('press_diode_amber', 'diodeAmber', [0.42, 2.05, 0.29]);
  f.hoodedDiode('press_diode_crimson', 'diodeCrimson', [0.54, 2.05, 0.29]);

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_station_supply_locker — Battered bolted steel quartermaster supply locker
// ---------------------------------------------------------------------------
function buildGritStationSupplyLocker() {
  const f = new GritStationForge('grit_station_supply_locker');

  // Concrete corner runner blocks + stenciled quartermaster crate base (minY = 0)
  for (const sx of [-0.66, 0.66]) {
    f.box('crate_concrete_skid', 'castConcrete', 0.28, 0.09, 0.86, { p: [sx, 0.045, 0] });
  }
  f.chamferBox('crate_base_body', 'crateOlive', 1.66, 0.34, 0.86, 0.02, { p: [0, 0.26, 0] });
  // Steel corner brackets & front manifest stencil on crate base
  for (const sx of [-0.81, 0.81]) {
    for (const sz of [-0.41, 0.41]) {
      f.box('crate_corner_iron', 'darkIron', 0.08, 0.36, 0.08, { p: [sx, 0.26, sz] });
    }
  }
  f.box('crate_front_trim', 'darkIron', 1.68, 0.06, 0.04, { p: [0, 0.4, 0.425] });
  f.box('crate_stencil_plate', 'stencilPlate', 0.48, 0.16, 0.025, { p: [-0.36, 0.24, 0.435] });
  f.box('crate_hazard_tag', 'hazardTrim', 0.34, 0.075, 0.025, { p: [0.46, 0.24, 0.435] });

  // Main battered bolted steel locker carcass (y = 0.43..1.96)
  f.chamferBox('locker_carcass', 'oxidizedSteel', 1.54, 1.52, 0.76, 0.02, { p: [0, 1.19, -0.02] });
  f.chamferBox('locker_top_overhang', 'darkIron', 1.62, 0.09, 0.84, 0.015, { p: [0, 1.98, 0] });
  f.box('locker_lintel_hazard', 'hazardTrim', 1.5, 0.065, 0.03, { p: [0, 1.98, 0.415] });

  // Twin recessed battered steel locker doors + vertical mullion seam
  for (const dx of [-0.37, 0.37]) {
    f.box('locker_door_leaf', 'crateOlive', 0.7, 1.4, 0.05, { p: [dx, 1.19, 0.36] });
    f.box('door_rust_kickplate', 'rustedIron', 0.66, 0.22, 0.02, { p: [dx, 0.6, 0.385] });
    // Recessed louvered vents in upper door panels (dark cavity + 6 angled iron louver slats)
    f.box('louver_recess', 'voidSoot', 0.46, 0.32, 0.025, { p: [dx, 1.64, 0.38] });
    for (let l = 0; l < 6; l++) {
      f.box('louver_slat', 'darkIron', 0.44, 0.022, 0.038, {
        p: [dx, 1.52 + l * 0.048, 0.39],
        r: [0.42, 0, 0],
      });
    }
    // Door stenciled unit plate & corner bolts
    f.box('door_stencil', 'stencilPlate', 0.28, 0.11, 0.02, { p: [dx, 1.36, 0.39] });
    for (const bx of [dx - 0.3, dx + 0.3]) {
      for (const by of [0.54, 1.19, 1.84]) {
        f.cyl('door_rivet', 'scarredSteel', 0.013, 0.013, 0.022, 6, { p: [bx, by, 0.39], r: ALONG_Z });
      }
    }
    // 3 heavy external barrel hinges per outer edge
    const hx = dx < 0 ? -0.74 : 0.74;
    for (const hy of [0.68, 1.19, 1.7]) {
      f.cyl('door_hinge_barrel', 'scarredSteel', 0.02, 0.02, 0.09, 6, { p: [hx, hy, 0.38] });
    }
  }

  // Center seam flange + heavy horizontal padlocked locking bar
  f.box('door_center_astragal', 'darkIron', 0.05, 1.44, 0.04, { p: [0, 1.19, 0.385] });
  f.box('locking_bar_rail', 'darkIron', 1.18, 0.07, 0.045, { p: [0, 1.14, 0.415] });
  for (const bx of [-0.52, 0.52]) {
    f.box('locking_bracket', 'scarredSteel', 0.08, 0.12, 0.06, { p: [bx, 1.14, 0.415] });
  }
  // Hasp + heavy tarnished brass/copper padlock at center
  f.box('padlock_hasp', 'scarredSteel', 0.07, 0.11, 0.05, { p: [0, 1.14, 0.435] });
  f.torus('padlock_shackle', 'rustedIron', 0.032, 0.008, 5, 8, { p: [0, 1.09, 0.46] });
  f.chamferBox('padlock_body', 'oxidizedCopper', 0.075, 0.085, 0.04, 0.008, { p: [0, 1.02, 0.46] });

  // Side steel grab bar, breather louver & draped inventory strap cable (-X & +X flanks)
  f.box('side_louver_recess', 'voidSoot', 0.025, 0.28, 0.4, { p: [0.77, 1.56, -0.02] });
  for (let l = 0; l < 5; l++) {
    f.box('side_louver_slat', 'darkIron', 0.035, 0.02, 0.38, {
      p: [0.78, 1.46 + l * 0.05, -0.02],
      r: [0, 0, -0.42],
    });
  }
  f.strut('side_grab_handle', 'scarredSteel', [-0.8, 0.96, 0.18], [-0.8, 1.24, 0.18], 0.014, 6);
  f.tube(
    'side_tether_cable',
    'darkRubber',
    [
      [-0.78, 1.62, 0.12],
      [-0.84, 1.26, 0.04],
      [-0.82, 0.88, -0.14],
      [-0.78, 0.64, -0.24],
    ],
    0.015,
    8,
    5,
  );

  // Upper-right hooded security status diode box
  f.hoodedDiode('locker_diode_amber', 'diodeAmber', [0.56, 1.98, 0.44]);
  f.hoodedDiode('locker_diode_crimson', 'diodeCrimson', [0.66, 1.98, 0.44]);

  return f;
}

// ---------------------------------------------------------------------------
// Catalog + Export -> Atlas Inject -> Optimize (Meshopt + WebP) -> Validate
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_station_workbench', build: buildGritStationWorkbench },
  { id: 'grit_station_telemetry_rack', build: buildGritStationTelemetryRack },
  { id: 'grit_station_salvage_press', build: buildGritStationSalvagePress },
  { id: 'grit_station_supply_locker', build: buildGritStationSupplyLocker },
];

async function exportWithGLTFExporter(scene) {
  const exporter = new GLTFExporter();
  const glbBuffer = await exporter.parseAsync(scene, { binary: true });
  return Buffer.from(glbBuffer);
}

function disposeScene(scene) {
  const mats = new Set();
  scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) mats.add(m);
      } else if (obj.material) {
        mats.add(obj.material);
      }
    }
  });
  for (const m of mats) m.dispose();
}

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

  const atlas = await buildGritStationAtlas();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-stations-grit-'));

  try {
    const results = [];
    for (const entry of CATALOG) {
      const forge = entry.build();
      forge.groundCenter();
      const { scene, totalTris, matCount } = forge.buildScene();

      if (totalTris > TRI_BUDGET) {
        throw new Error(`${entry.id} raw triangles (${totalTris}) exceed budget (${TRI_BUDGET})`);
      }
      if (matCount > 1) {
        throw new Error(`${entry.id} material count (${matCount}) exceeds 1`);
      }

      const rawBytes = await exportWithGLTFExporter(scene);
      disposeScene(scene);

      const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
      const texPath = path.join(tmpDir, `${entry.id}.tex.glb`);
      const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
      fs.writeFileSync(rawPath, rawBytes);

      const doc = await io.read(rawPath);
      const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
      for (const mat of doc.getRoot().listMaterials()) {
        const baseTex = doc
          .createTexture('grit_station_baseColor')
          .setImage(atlas.baseColorPng)
          .setMimeType('image/png');
        const mrTex = doc
          .createTexture('grit_station_metallicRoughness')
          .setImage(atlas.mrPng)
          .setMimeType('image/png');
        const normTex = doc
          .createTexture('grit_station_normal')
          .setImage(atlas.normalPng)
          .setMimeType('image/png');
        const emTex = doc
          .createTexture('grit_station_emissive')
          .setImage(atlas.emissivePng)
          .setMimeType('image/png');

        const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(1.2);
        mat
          .setBaseColorFactor([1, 1, 1, 1])
          .setRoughnessFactor(1.0)
          .setMetallicFactor(1.0)
          .setBaseColorTexture(baseTex)
          .setMetallicRoughnessTexture(mrTex)
          .setNormalTexture(normTex)
          .setNormalScale(0.85)
          .setEmissiveFactor([1, 1, 1])
          .setEmissiveTexture(emTex)
          .setExtension('KHR_materials_emissive_strength', strength);
      }
      await io.write(texPath, doc);

      execFileSync(
        CLI,
        [
          'optimize',
          texPath,
          outPath,
          '--compress',
          'meshopt',
          '--texture-compress',
          'webp',
          '--texture-size',
          '1024',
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

      const valOut = execFileSync(CLI, ['validate', outPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (!/No errors found/.test(valOut)) {
        throw new Error(`Validation failed for ${outPath}:\n${valOut}`);
      }

      const lintOut = execFileSync(process.execPath, [ASSET_LINT, outPath, 'prop'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (!/\bOK\b/.test(lintOut)) {
        throw new Error(`asset-lint failed for ${outPath}:\n${lintOut}`);
      }

      const finalDoc = await io.read(outPath);
      const report = inspect(finalDoc);
      const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
      const materials = report.materials.properties.length;
      const kb = Number((fs.statSync(outPath).size / 1024).toFixed(2));
      const bboxMin = report.scenes.properties[0]?.bboxMin ?? [0, 0, 0];
      const bboxMax = report.scenes.properties[0]?.bboxMax ?? [0, 0, 0];

      if (tris > TRI_BUDGET) {
        throw new Error(`${entry.id} optimized triangles (${tris}) exceed budget (${TRI_BUDGET})`);
      }
      if (materials !== 1) {
        throw new Error(`${entry.id} material count (${materials}) must be 1`);
      }
      if (Math.abs(bboxMin[1]) > 0.05) {
        throw new Error(`${entry.id} pivot not on ground (minY=${bboxMin[1]})`);
      }

      results.push({
        id: entry.id,
        file: path.relative(ROOT, outPath),
        tris,
        mats: materials,
        kb,
        minY: Number(bboxMin[1].toFixed(4)),
        maxY: Number(bboxMax[1].toFixed(4)),
        validate: '0 errors',
        lint: 'OK',
      });
      console.log(
        `[forge-stations-grit] ${entry.id}.glb | ${tris}/${TRI_BUDGET} tris | ${materials} mat | ${kb} KB | y=${bboxMin[1].toFixed(4)}..${bboxMax[1].toFixed(4)} | validate=0 errors | lint=OK`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
