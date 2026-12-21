/**
 * Forges one landmark per later outpost (II to V), per zone of Sectors II to V and for the last map.
 * Each model carries its own mural: a 1024x1024 atlas holds the picture (upper three quarters) and
 * eight surface cells (bottom row), so a landmark is one material and one draw call in the game.
 * Everything here is drawn by this script; no outside material is used. Same input, same bytes.
 *
 *   node scripts/forge-sector-landmarks.mjs [id ...]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/assets/landmarks');
const CLI = path.join(ROOT, 'node_modules/.bin/gltf-transform');
const SIZE = 1024;
const MURAL_H = 768;
const CELLS = 8;
const CELL_W = SIZE / CELLS;
const EMISSIVE_STRENGTH = 1.3;
const MAX_TRIS = 4000;

// --- numbers and drawing helpers -------------------------------------------------------------
function rngFrom(text) {
  let s = 2166136261;
  for (const ch of text) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Number(n.toFixed(2));
const range = (n) => Array.from({ length: n }, (_, i) => i);
const line = (x1, y1, x2, y2, c, w = 2, o = 1) =>
  `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
const ring = (x, y, r, c, w = 2, o = 1, dash = '') =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const disc = (x, y, r, c, o = 1) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}" opacity="${o}"/>`;
const rect = (x, y, w, h, c, o = 1) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}" opacity="${o}"/>`;
const poly = (pts, c, o = 1) =>
  `<polygon points="${pts.map((p) => p.map(f).join(',')).join(' ')}" fill="${c}" opacity="${o}"/>`;
const stroke = (pts, c, w = 2, o = 1) =>
  `<polyline points="${pts.map((p) => p.map(f).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" opacity="${o}"/>`;
const at = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
const hexagon = (cx, cy, r) => range(6).map((i) => at(cx, cy, r, (i / 6) * Math.PI * 2 + Math.PI / 6));
/** The unit seen from behind: the one figure that returns in several murals. */
const unit = (x, y, h, c, o = 1) =>
  [
    disc(x, y - h * 0.92, h * 0.075, c, o),
    poly(
      [
        [x - h * 0.13, y - h * 0.8],
        [x + h * 0.13, y - h * 0.8],
        [x + h * 0.17, y - h * 0.36],
        [x + h * 0.09, y],
        [x + h * 0.02, y],
        [x, y - h * 0.32],
        [x - h * 0.02, y],
        [x - h * 0.09, y],
        [x - h * 0.17, y - h * 0.36],
      ],
      c,
      o,
    ),
  ].join('');

// --- geometry helpers: every part names the atlas cell it is painted with -----------------------
const FRAME = 0; // dark structure
const STEEL = 1;
const STONE = 2; // the sector's own mass material
const PAINT = 3; // accent as dull paint
const GLOW = 4; // accent as light
const GLOW2 = 5; // second light
const TRIM = 6;
const SOOT = 7;

class Build {
  parts = [];
  add(geo, cell, m) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (m) g.applyMatrix4(m);
    const uv = g.attributes.uv;
    const pad = 0.06;
    for (let i = 0; i < uv.count; i++) {
      const u = pad + THREE.MathUtils.clamp(uv.getX(i), 0, 1) * (1 - pad * 2);
      const v = pad + THREE.MathUtils.clamp(uv.getY(i), 0, 1) * (1 - pad * 2);
      uv.setXY(i, (cell + u) / CELLS, MURAL_H / SIZE + v * (1 - MURAL_H / SIZE));
    }
    this.parts.push(g);
    return this;
  }
  box(cell, w, h, d, x, y, z, r = [0, 0, 0]) {
    return this.add(new THREE.BoxGeometry(w, h, d), cell, pose(x, y, z, r));
  }
  cyl(cell, r1, r2, h, x, y, z, r = [0, 0, 0], seg = 14) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), cell, pose(x, y, z, r));
  }
  torus(cell, radius, tube, x, y, z, r = [0, 0, 0], arc = Math.PI * 2, seg = 36) {
    return this.add(new THREE.TorusGeometry(radius, tube, 6, seg, arc), cell, pose(x, y, z, r));
  }
  ball(cell, r, x, y, z, detail = 1) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), cell, pose(x, y, z));
  }
  rod(cell, a, b, r = 0.025, r2 = r, seg = 6) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const m = new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r2, r, dir.length(), seg), cell, m);
  }
  /** A slab with the mural (or the window u0..u1, v0..v1 of it) on both faces. */
  mural(w, h, x, y, z, { r = [0, 0, 0], u0 = 0, u1 = 1, v0 = 0, v1 = 1, back = FRAME, d = 0.06 } = {}) {
    this.box(back, w + 0.05, h + 0.05, d, x, y, z, r);
    const m = pose(x, y, z, r);
    for (const side of [1, -1]) {
      const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
      g.rotateY(side === 1 ? 0 : Math.PI);
      g.translate(0, 0, side * (d / 2 + 0.006));
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), (v0 + (1 - uv.getY(i)) * (v1 - v0)) * (MURAL_H / SIZE));
      }
      g.applyMatrix4(m);
      this.parts.push(g);
    }
    return this;
  }
  /** A flat polygon plate cut out of the mural, `pts` in metres around its centre. */
  shard(pts, x, y, z, r, scale) {
    const shape = new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(px, py)));
    const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
    plate.translate(0, 0, -0.056);
    this.add(plate, FRAME, pose(x, y, z, r));
    for (const side of [1, -1]) {
      const g = new THREE.ShapeGeometry(shape).toNonIndexed();
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const u = THREE.MathUtils.clamp(0.5 + (pos.getX(i) + x) / scale[0], 0, 1);
        const v = THREE.MathUtils.clamp(0.5 - (pos.getY(i) + y - scale[2]) / scale[1], 0, 1);
        uv.setXY(i, u, v * (MURAL_H / SIZE));
      }
      if (side === -1) {
        for (const a of [pos, uv]) {
          for (let i = 0; i < a.count; i += 3) {
            for (let k = 0; k < a.itemSize; k++) {
              const t = a.getComponent(i + 1, k);
              a.setComponent(i + 1, k, a.getComponent(i + 2, k));
              a.setComponent(i + 2, k, t);
            }
          }
        }
        g.translate(0, 0, -0.062);
      }
      g.computeVertexNormals();
      g.applyMatrix4(pose(x, y, z, r));
      this.parts.push(g);
    }
    return this;
  }
}
function pose(x, y, z, r = [0, 0, 0]) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(1, 1, 1),
  );
}
const plinth = (b, w = 2.2, d = 0.9, cell = STONE) =>
  b.box(cell, w, 0.16, d, 0, 0.08, 0).box(SOOT, w - 0.12, 0.05, d - 0.12, 0, 0.185, 0);

// Cell colours: [frame, steel, stone, paint, glow, glow2, trim, soot]
const DARK = ['#17191E', '#5B616B', '#2D3035', '#000000', '#000000', '#000000', '#7A8089', '#0B0C0F'];
const PALE = ['#2A2C31', '#8D9299', '#D8D8DC', '#000000', '#000000', '#000000', '#B8BBC2', '#55585E'];
const cells = (base, paint, glow, glow2, over = {}) => {
  const c = [...base];
  c[PAINT] = paint;
  c[GLOW] = glow;
  c[GLOW2] = glow2;
  for (const [k, v] of Object.entries(over)) c[Number(k)] = v;
  return c;
};

// --- the seventeen designs ----------------------------------------------------------------------
/** `mural` returns [painted svg body, light svg body]; the light layer is what glows. */
const DESIGNS = {
  /** A ladle on its gantry, tilted for a pour nobody ordered. */
  outpost_foundry_ladle: {
    cells: cells(DARK, '#8A5A1E', '#E89830', '#228E84', { [STONE]: '#3A2C20' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#14100C')];
      const light = [];
      for (const row of range(9))
        for (const col of range(11))
          paint.push(
            `<g opacity="${f(0.25 + r() * 0.5)}">${stroke([...hexagon(col * 104 + (row % 2) * 52, row * 90, 56), hexagon(col * 104 + (row % 2) * 52, row * 90, 56)[0]], '#5A4028', 3)}</g>`,
          );
      paint.push(
        poly(
          [
            [300, 90],
            [724, 90],
            [660, 330],
            [364, 330],
          ],
          '#3A2A1C',
        ),
        rect(280, 70, 464, 34, '#6B4A2A'),
      );
      for (const i of range(7))
        light.push(
          stroke(
            [
              [512 + (i - 3) * 7, 330],
              [512 + (i - 3) * 9, 520],
              [512 + (i - 3) * 46, 690],
            ],
            i % 2 ? '#E89830' : '#FFC46A',
            7 - Math.abs(i - 3),
          ),
        );
      light.push(
        rect(130, 690, 764, 14, '#E89830'),
        ...range(30).map((i) => rect(140 + i * 25, 720, 4, i % 5 ? 12 : 26, '#228E84')),
      );
      return [paint, light];
    },
    build(b) {
      plinth(b, 2.4, 1.1).mural(1.9, 1.05, 0, 0.82, -0.34);
      for (const s of [-1, 1]) {
        b.box(FRAME, 0.16, 2.9, 0.22, s * 1.05, 1.65, 0).box(PAINT, 0.2, 0.3, 0.26, s * 1.05, 1.0, 0);
        b.rod(STEEL, [s * 1.05, 2.4, 0], [s * 0.6, 3.05, 0], 0.045);
        b.cyl(TRIM, 0.13, 0.13, 0.16, s * 0.94, 2.3, 0.05, [0, 0, Math.PI / 2]);
      }
      b.box(FRAME, 2.4, 0.2, 0.3, 0, 3.1, 0).box(PAINT, 0.5, 0.12, 0.36, 0, 2.98, 0);
      b.cyl(STONE, 0.6, 0.44, 0.95, 0, 2.2, 0.08, [0.5, 0, 0], 20).torus(STEEL, 0.6, 0.05, 0, 2.62, 0.31, [
        Math.PI / 2 + 0.5,
        0,
        0,
      ]);
      b.cyl(GLOW, 0.52, 0.52, 0.03, 0, 2.632, 0.316, [0.5, 0, 0], 20);
      b.rod(GLOW, [0, 2.37, 0.85], [0, 0.22, 0.42], 0.05, 0.035).box(GLOW2, 1.5, 0.03, 0.05, 0, 0.2, 0.5);
    },
  },
  /** One lens, taken out of its housing so it can look back. */
  outpost_gallery_iris: {
    cells: cells(DARK, '#4A3A6E', '#9C74E4', '#18B8AC', { [STONE]: '#221C2C' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#0C0A12')];
      const light = [];
      for (const i of range(22))
        paint.push(
          ring(
            512,
            384,
            40 + i * 24,
            i % 3 ? '#4A3F66' : '#8A8F9C',
            i % 3 ? 2 : 6,
            0.9,
            i % 2 ? '' : `${f(30 + r() * 90)} ${f(8 + r() * 20)}`,
          ),
        );
      for (const i of range(9)) {
        const a = (i / 9) * Math.PI * 2;
        paint.push(
          poly([at(512, 384, 90, a), at(512, 384, 300, a + 0.45), at(512, 384, 300, a + 0.78)], '#2C2440'),
        );
      }
      light.push(
        ring(512, 384, 90, '#9C74E4', 10),
        ring(512, 384, 312, '#9C74E4', 3),
        stroke(
          [
            [120, 700],
            [512, 384],
            [930, 60],
          ],
          '#18B8AC',
          5,
        ),
        disc(512, 384, 16, '#F2EEFF'),
      );
      return [paint, light];
    },
    build(b) {
      plinth(b, 1.9, 1.0);
      b.mural(1.55, 1.16, 0, 1.95, 0);
      b.torus(STEEL, 1.1, 0.09, 0, 1.95, 0)
        .torus(FRAME, 1.22, 0.05, 0, 1.95, 0)
        .torus(GLOW, 1.0, 0.02, 0, 1.95, 0.07);
      for (const i of range(9)) {
        const a = (i / 9) * Math.PI * 2;
        b.box(PAINT, 0.36, 0.13, 0.05, Math.cos(a) * 0.98, 1.95 + Math.sin(a) * 0.98, 0.1, [0, 0, a + 0.7]);
      }
      for (const [x, z] of [
        [-0.75, 0.32],
        [0.75, 0.32],
        [0, -0.42],
      ])
        b.rod(FRAME, [x, 0.18, z], [x * 0.55, 1.0, z * 0.2], 0.06, 0.04);
      b.rod(GLOW2, [-0.7, 0.24, 0.4], [0.7, 0.24, 0.4], 0.02);
    },
  },
  /** The outpost drawn as a folded sheet. The redactions are part of the plan. */
  outpost_bleach_fold: {
    cells: cells(PALE, '#A8162A', '#D41C34', '#1888B8'),
    mural(r) {
      const ink = '#1A1B20';
      const paint = [rect(0, 0, 1024, 768, '#ECECEF')];
      for (const i of range(26))
        paint.push(line(i * 41, 0, i * 41, 768, '#B9BCC6', 1), line(0, i * 41, 1024, i * 41, '#B9BCC6', 1));
      paint.push(
        `<g fill="none" stroke="${ink}" stroke-width="7"><path d="M120 130H520V320H700V130H900V640H620V500H360V640H120Z"/><path d="M360 500V320M520 320H360M700 320V500M820 640V430" stroke-width="4"/></g>`,
      );
      for (const [x, y] of [
        [230, 230],
        [430, 420],
        [610, 410],
        [800, 240],
        [240, 560],
        [760, 560],
      ])
        paint.push(
          ring(x, y, 26, ink, 4),
          line(x - 40, y, x + 40, y, ink, 2),
          line(x, y - 40, x, y + 40, ink, 2),
        );
      for (const _ of range(9)) paint.push(rect(60 + r() * 760, 60 + r() * 620, 70 + r() * 130, 22, ink));
      const light = [
        stroke(
          [
            [120, 700],
            [230, 560],
            [430, 420],
            [610, 410],
            [800, 240],
            [960, 80],
          ],
          '#D41C34',
          6,
        ),
        ring(800, 240, 48, '#1888B8', 6),
      ];
      return [paint, light];
    },
    build(b) {
      plinth(b, 2.5, 1.0);
      for (const i of range(4)) {
        const s = i % 2 ? 1 : -1;
        b.mural(0.62, 2.55, -0.9 + i * 0.6, 1.52, 0, {
          r: [0, s * 0.42, 0],
          u0: i / 4,
          u1: (i + 1) / 4,
          back: STONE,
        });
      }
      for (const i of range(5))
        b.rod(
          FRAME,
          [-1.2 + i * 0.6, 0.18, i % 2 ? 0.14 : -0.14],
          [-1.2 + i * 0.6, 3.0, i % 2 ? 0.14 : -0.14],
          0.025,
        );
      b.box(GLOW, 0.05, 2.7, 0.05, -1.29, 1.55, -0.14).box(GLOW2, 2.3, 0.03, 0.04, 0, 0.21, 0.42);
      b.box(TRIM, 0.4, 0.3, 0.3, 0.85, 0.33, 0.35).box(PAINT, 0.42, 0.04, 0.32, 0.85, 0.5, 0.35);
    },
  },
  /** The last relay mast. It still answers, one beat after every word. */
  outpost_collapse_mast: {
    cells: cells(DARK, '#5E1420', '#F0F0F2', '#FF2442', { [STONE]: '#1B1C21' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#08080B')];
      const light = [];
      for (const k of range(16)) {
        const y = 60 + k * 44;
        const pts = range(70).map((i) => [i * 15, y - Math.exp(-(((i - 34) / 13) ** 2)) * (30 + r() * 95)]);
        paint.push(stroke(pts, '#7E828C', 3, 0.85));
      }
      for (const _ of range(110)) {
        const x = 512 + r() ** 0.6 * 512;
        paint.push(rect(x, r() * 768, 10 + r() * 46, 8 + r() * 18, r() > 0.3 ? '#08080B' : '#C9CBD1'));
      }
      light.push(
        stroke(
          range(36).map((i) => [i * 15, 404 - Math.exp(-(((i - 26) / 7) ** 2)) * 190]),
          '#F0F0F2',
          6,
        ),
        rect(546, 392, 60, 14, '#FF2442'),
        rect(640, 392, 24, 14, '#FF2442'),
        rect(700, 392, 8, 14, '#FF2442'),
      );
      return [paint, light];
    },
    build(b) {
      plinth(b, 2.1, 1.1);
      for (const [x, z] of [
        [-0.24, -0.2],
        [0.24, -0.2],
        [0, 0.24],
      ])
        b.rod(FRAME, [x * 2, 0.18, z * 2], [x * 0.4, 3.1, z * 0.4], 0.05, 0.03);
      for (const y of [0.8, 1.4, 2.0, 2.6])
        b.torus(STEEL, 0.44 - y * 0.12, 0.022, 0, y, 0, [Math.PI / 2, 0, 0], Math.PI * 2, 12);
      b.torus(PAINT, 0.8, 0.045, 0, 2.5, 0, [1.25, 0.25, 0], 4.6).torus(
        TRIM,
        0.55,
        0.035,
        0,
        2.8,
        0,
        [1.9, -0.3, 0],
        5.2,
      );
      const q = [0, 0.24, 0.45, 0.68, 0.86];
      for (const i of range(4)) {
        const u0 = q[i];
        const u1 = q[i + 1];
        b.mural(
          (u1 - u0) * 2,
          1.1,
          u0 + u1 - 0.86 + i * 0.09,
          1.05 + [0, 0.1, -0.12, 0.28][i],
          0.55 - i * 0.1,
          { r: [0, 0, [0, 0.05, -0.1, 0.22][i]], u0, u1 },
        );
      }
      b.ball(GLOW2, 0.07, 0, 3.13, 0).rod(GLOW, [0, 0.3, 0], [0, 3.0, 0], 0.018);
    },
  },
  /** Twelve lamps and one spectrum line. The lamps check the line, not the room. */
  sodium_lamp_rack: {
    cells: cells(DARK, '#8C6A34', '#F4E2C0', '#EA982E', { [STONE]: '#4A4740' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#1B1A17')];
      for (const _ of range(150)) {
        const x = r() * 1024;
        paint.push(line(x, 90, x, 520, '#6E6A60', 1 + r() * 4, 0.15 + r() * 0.5));
      }
      paint.push(
        rect(0, 520, 1024, 6, '#8E8C86'),
        ...range(52).map((i) => rect(i * 20, 526, 3, i % 5 ? 16 : 38, '#8E8C86')),
      );
      for (const row of range(3))
        for (const col of range(16))
          paint.push(
            disc(34 + col * 64, 610 + row * 56, 20, '#3C3930'),
            ring(34 + col * 64, 610 + row * 56, 20, '#7A756A', 2),
          );
      const light = [rect(584, 60, 12, 460, '#EA982E'), rect(606, 60, 18, 460, '#FFC46A')];
      for (const [c, w] of [
        [2, 0],
        [7, 1],
        [11, 2],
        [14, 1],
      ])
        light.push(disc(34 + c * 64, 610 + w * 56, 14, '#F4E2C0'));
      return [paint, light];
    },
    build(b) {
      plinth(b, 2.2, 1.0).mural(1.9, 1.2, 0, 0.9, 0.05);
      b.box(FRAME, 0.1, 3.0, 0.14, -1.03, 1.65, 0).box(FRAME, 0.1, 3.0, 0.14, 1.03, 1.65, 0);
      for (const row of range(3)) {
        const y = 1.78 + row * 0.48;
        b.box(STEEL, 2.0, 0.06, 0.08, 0, y, -0.06);
        for (const col of range(4)) {
          const x = -0.72 + col * 0.48;
          const dead = (row * 4 + col) % 5 === 3;
          b.cyl(FRAME, 0.21, 0.13, 0.2, x, y, 0.06, [Math.PI / 2, 0, 0], 14);
          b.cyl(
            dead ? SOOT : (row + col) % 3 === 0 ? GLOW2 : GLOW,
            0.17,
            0.17,
            0.02,
            x,
            y,
            0.17,
            [Math.PI / 2, 0, 0],
            14,
          );
        }
      }
      b.box(PAINT, 2.2, 0.1, 0.24, 0, 3.12, 0);
    },
  },
  /** Two poles and the fluid that will not fall between them. */
  ferrofluid_poles: {
    cells: cells(DARK, '#7A361C', '#E0601C', '#9AA2AA', { [STONE]: '#3A271C', [SOOT]: '#060608' }),
    mural() {
      const paint = [rect(0, 0, 1024, 768, '#160E0A')];
      for (const i of range(17)) {
        const k = (i - 8) / 8;
        const bow = k * 620;
        paint.push(
          `<path d="M190 384C360 ${f(384 + bow)} 664 ${f(384 + bow)} 834 384" fill="none" stroke="${i % 2 ? '#8A4A2C' : '#9AA2AA'}" stroke-width="${i % 2 ? 3 : 5}"/>`,
        );
      }
      const spikes = [];
      for (const i of range(28)) {
        const a = (i / 28) * Math.PI * 2;
        spikes.push(at(512, 384, i % 2 ? 78 : 148 + 40 * Math.abs(Math.cos(a)), a));
      }
      paint.push(poly(spikes, '#030304'), disc(512, 384, 84, '#030304'));
      const light = [
        ring(190, 384, 62, '#E0601C', 12),
        ring(834, 384, 62, '#9AA2AA', 12),
        disc(190, 384, 20, '#E0601C'),
        disc(490, 350, 9, '#DDE2E8'),
      ];
      return [paint, light];
    },
    build(b) {
      plinth(b, 2.4, 1.1).mural(1.5, 1.05, 0, 0.8, -0.38);
      for (const s of [-1, 1]) {
        b.box(STONE, 0.4, 2.2, 0.5, s * 1.0, 1.28, 0).box(STEEL, 0.5, 0.12, 0.6, s * 1.0, 2.4, 0);
        for (const i of range(6))
          b.torus(PAINT, 0.31, 0.045, s * 1.0, 0.6 + i * 0.28, 0, [Math.PI / 2, 0, 0], Math.PI * 2, 10);
        b.cyl(TRIM, 0.17, 0.3, 0.45, s * 0.78, 2.7, 0, [0, 0, s * 0.9], 14);
        b.cyl(s < 0 ? GLOW : GLOW2, 0.19, 0.19, 0.03, s * 0.6, 2.84, 0, [0, 0, s * 0.9], 14);
      }
      b.ball(SOOT, 0.3, 0, 2.75, 0, 2);
      const g = new THREE.IcosahedronGeometry(1, 1).attributes.position;
      const seen = new Set();
      for (const i of range(g.count)) {
        const v = new THREE.Vector3().fromBufferAttribute(g, i).normalize();
        const key = v
          .toArray()
          .map((n) => n.toFixed(2))
          .join();
        if (seen.has(key)) continue;
        seen.add(key);
        const reach = 0.36 + 0.24 * Math.abs(v.x);
        b.rod(
          SOOT,
          [v.x * 0.2, 2.75 + v.y * 0.2, v.z * 0.2],
          [v.x * reach, 2.75 + v.y * reach * 0.75, v.z * reach],
          0.09,
          0.004,
        );
      }
    },
  },
  /** Things the resin kept. One of them is a unit, one is a lunch. */
  amber_comb_wall: {
    cells: cells(DARK, '#8A5712', '#E09A2A', '#F2D08A', { [STONE]: '#3B2912', [TRIM]: '#9C641C' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#2A1B08')];
      for (const row of range(7))
        for (const col of range(8)) {
          const x = col * 140 + (row % 2) * 70;
          const y = row * 121;
          paint.push(
            poly(hexagon(x, y, 72), ['#6E4410', '#8A5712', '#5A370C', '#A36A18'][Math.floor(r() * 4)]),
          );
          if (r() > 0.6)
            paint.push(disc(x + (r() - 0.5) * 50, y + (r() - 0.5) * 50, 6 + r() * 16, '#C98A2C', 0.8));
        }
      paint.push(
        unit(490, 440, 160, '#1B1005'),
        rect(680, 330, 70, 44, '#1B1005'),
        rect(700, 318, 30, 12, '#1B1005'),
      );
      const light = [];
      for (const [x, y] of [
        [210, 121],
        [490, 363],
        [700, 363],
        [280, 605],
        [910, 121],
      ])
        light.push(stroke([...hexagon(x, y, 66), hexagon(x, y, 66)[0]], '#E09A2A', 6));
      return [paint, light];
    },
    build(b, r) {
      plinth(b, 2.3, 0.9);
      const R = 0.36;
      for (const row of range(5))
        for (const col of range(row % 2 ? 3 : 4)) {
          if (row === 4 && col !== 1 && col !== 2) continue;
          const x = -0.96 + col * 0.64 + (row % 2) * 0.32;
          const y = 0.56 + row * 0.55;
          const depth = 0.22 + r() * 0.3;
          b.cyl(row + col === 3 ? PAINT : STONE, R, R, depth, x, y, 0, [Math.PI / 2, 0, 0], 6);
          const pts = hexagon(0, 0, R * 0.84);
          b.shard(pts, x, y, depth / 2 + 0.03, [0, 0, 0], [2.5, 2.9, 1.65]);
          if (r() > 0.45)
            b.ball(
              r() > 0.5 ? GLOW : GLOW2,
              0.05 + r() * 0.05,
              x + (r() - 0.5) * 0.3,
              y - 0.28,
              depth / 2 + 0.05,
              1,
            );
        }
      for (const x of [-0.5, 0.15, 0.7])
        b.rod(GLOW, [x, 0.55, 0.3], [x, 0.24 + r() * 0.1, 0.32], 0.03, 0.012);
    },
  },
  /** Petals of glass, open to a light that is off by a few nanometres. */
  bloom_petal_fan: {
    cells: cells(DARK, '#5B4588', '#B088FF', '#4A70C8', { [STONE]: '#221D2E' }),
    mural() {
      const paint = [rect(0, 0, 1024, 768, '#0E0B16')];
      for (const layer of range(5))
        for (const i of range(16)) {
          const a = (i / 16) * Math.PI * 2 + layer * 0.2;
          const len = 470 - layer * 80;
          paint.push(
            `<path d="M512 384Q${at(512, 384, len * 0.6, a - 0.22)
              .map(f)
              .join(' ')} ${at(512, 384, len, a).map(f).join(' ')}Q${at(512, 384, len * 0.6, a + 0.22)
              .map(f)
              .join(
                ' ',
              )} 512 384" fill="${['#1E1830', '#2C2348', '#3E3166', '#574590', '#7A62BC'][layer]}" stroke="#8E7BC0" stroke-width="1.5"/>`,
          );
        }
      const light = [disc(512, 384, 34, '#D9C8FF'), ring(512, 384, 60, '#B088FF', 5)];
      for (const i of range(16))
        light.push(
          line(
            ...at(512, 384, 70, (i / 16) * Math.PI * 2),
            ...at(512, 384, 150, (i / 16) * Math.PI * 2),
            i % 2 ? '#4A70C8' : '#B088FF',
            4,
          ),
        );
      return [paint, light];
    },
    build(b) {
      plinth(b, 1.9, 1.0).cyl(STONE, 0.28, 0.42, 0.7, 0, 0.5, 0, [0, 0, 0], 8);
      const n = 7;
      for (const i of range(n)) {
        const a = -1.2 + (i / (n - 1)) * 2.4;
        const len = 2.0 - Math.abs(a) * 0.35;
        const mid = 0.55 + len / 2;
        b.mural(0.42, len, Math.sin(a) * mid * 0.92, 0.75 + Math.cos(a) * mid, 0.05 - Math.abs(a) * 0.16, {
          r: [-0.08, 0, -a],
          u0: i / n,
          u1: (i + 1) / n,
          d: 0.04,
        });
        const tip = 0.62 + len;
        b.ball(i % 2 ? GLOW2 : GLOW, 0.05, Math.sin(a) * tip * 0.92, 0.75 + Math.cos(a) * tip, 0.05);
      }
      b.ball(GLOW, 0.2, 0, 0.95, 0.14, 2).torus(TRIM, 0.3, 0.03, 0, 0.95, 0.12);
    },
  },
  /** Three panels, three units. The middle one has already turned round. */
  triptych_hinge: {
    cells: cells(DARK, '#4A2470', '#F2F2F5', '#883CD0', { [STONE]: '#1C1C22' }),
    mural() {
      const paint = [rect(0, 0, 1024, 768, '#0B0B0E')];
      for (const i of range(3)) {
        const x = i * 341.33;
        paint.push(rect(x + 14, 20, 313, 728, ['#1A1A20', '#D9D9DE', '#1A1A20'][i]));
        paint.push(unit(x + 171, 690, i === 1 ? 470 : 400, ['#8E8E98', '#0B0B0E', '#4C4C55'][i]));
        for (const k of range(12))
          paint.push(
            line(x + 14, 60 + k * 58, x + 327, 60 + k * 58, i === 1 ? '#BDBDC6' : '#2A2A32', 2, 0.6),
          );
      }
      const light = [
        ring(171, 300, 130, '#883CD0', 6),
        ring(512, 250, 150, '#F2F2F5', 9),
        ring(853, 300, 130, '#883CD0', 6),
        rect(496, 232, 32, 7, '#FFFFFF'),
      ];
      return [paint, light];
    },
    build(b) {
      plinth(b, 2.7, 1.0);
      b.mural(0.95, 2.5, 0, 1.55, -0.12, { u0: 1 / 3, u1: 2 / 3 });
      for (const s of [-1, 1]) {
        b.mural(0.78, 2.1, s * 0.93, 1.32, 0.1, {
          r: [0, -s * 0.55, 0],
          u0: s < 0 ? 0 : 2 / 3,
          u1: s < 0 ? 1 / 3 : 1,
        });
        for (const y of [0.6, 1.3, 2.0]) b.cyl(TRIM, 0.05, 0.05, 0.24, s * 0.56, y, -0.06, [0, 0, 0], 8);
        b.box(GLOW2, 0.03, 2.0, 0.03, s * 1.3, 1.32, 0.33);
      }
      b.torus(GLOW, 0.44, 0.022, 0, 2.62, -0.12, [0, 0, 0], Math.PI, 24)
        .box(STEEL, 1.1, 0.08, 0.2, 0, 2.86, -0.12)
        .box(PAINT, 0.5, 0.05, 0.3, 0, 0.23, 0.22);
    },
  },
  /** White light goes in. What comes out is on the list of banned colours. */
  prism_tower: {
    cells: cells(DARK, '#7A1528', '#18E0D0', '#FF2442', { [STONE]: '#2A1218' }),
    mural() {
      // One beam, five polariser plates, each turned a little further. Less gets through every time.
      const paint = [rect(0, 0, 1024, 768, '#13060A')];
      for (const i of range(44)) paint.push(line(i * 24, 0, i * 24, 768, '#2A1018', 4));
      const light = [];
      for (const i of range(5)) {
        const cy = 90 + i * 147;
        const turn = i * 0.32;
        const [ax, ay] = at(512, cy, 124, turn);
        const plate = `<g transform="translate(512 ${cy}) scale(1 0.42) rotate(${f((turn * 180) / Math.PI)})">`;
        const slits = range(15).map((k) => {
          const x = (k - 7) * 32;
          const half = Math.sqrt(250 * 250 - x * x);
          return line(x, -half, x, half, i % 2 ? '#7A3044' : '#2C6A74', 9);
        });
        paint.push(
          `${plate}${disc(0, 0, 250, '#1F0C12')}${slits.join('')}${ring(0, 0, 250, '#C9CCD4', 8)}</g>`,
        );
        light.push(disc(ax, cy + (ay - cy) * 0.42, 9, i % 2 ? '#FF2442' : '#18E0D0'));
        if (i < 4) light.push(rect(512 - (26 - i * 6) / 2, cy + 12, 26 - i * 6, 128, '#18E0D0', 1 - i * 0.2));
      }
      return [paint, light];
    },
    build(b) {
      plinth(b, 1.9, 1.4);
      for (const i of range(3)) {
        const a = (i / 3) * Math.PI * 2;
        b.mural(1.18, 2.1, Math.sin(a) * 0.36, 1.45, Math.cos(a) * 0.36, {
          r: [0, a, 0],
          u0: 0.15,
          u1: 0.75,
          d: 0.04,
        });
        const c = a + Math.PI / 3;
        b.rod(
          STEEL,
          [Math.sin(c) * 0.74, 0.2, Math.cos(c) * 0.74],
          [Math.sin(c) * 0.74, 2.6, Math.cos(c) * 0.74],
          0.05,
        );
        b.rod(STEEL, [Math.sin(c) * 0.74, 2.6, Math.cos(c) * 0.74], [0, 3.15, 0], 0.05, 0.02);
        b.rod(
          GLOW,
          [Math.sin(c) * 0.8, 0.24, Math.cos(c) * 0.8],
          [Math.sin(c) * 0.8, 2.5, Math.cos(c) * 0.8],
          0.014,
        );
      }
      b.rod(GLOW2, [-1.15, 2.2, 0.55], [-0.2, 2.75, 0.1], 0.022)
        .cyl(PAINT, 0.1, 0.14, 0.3, -1.15, 2.2, 0.55, [0, 0, -1.05], 10)
        .rod(FRAME, [-1.15, 0, 0.55], [-1.15, 2.12, 0.55], 0.04);
      b.ball(GLOW, 0.08, 0, 3.1, 0);
    },
  },
  /** A door with no wall. The picture shows what is behind it, which is more of the same. */
  void_door_frame: {
    cells: cells(PALE, '#7A3862', '#C45A9C', '#8E8638'),
    mural() {
      const paint = [rect(0, 0, 1024, 768, '#F2F2F5'), rect(0, 500, 1024, 268, '#DCDCE2')];
      for (const i of range(25)) paint.push(line(512, 500, -1000 + i * 126, 768, '#A6A6B2', 2));
      for (const i of range(9))
        paint.push(line(0, 500 + (i * i * 268) / 72, 1024, 500 + (i * i * 268) / 72, '#A6A6B2', 2));
      for (const i of range(6)) {
        const s = 0.68 ** i;
        paint.push(
          `<rect x="${f(512 - 170 * s)}" y="${f(500 - 430 * s)}" width="${f(340 * s)}" height="${f(430 * s + 90 * s)}" fill="none" stroke="#585260" stroke-width="${f(12 * s)}"/>`,
        );
      }
      paint.push(unit(512, 522, 74, '#1A1B20'));
      return [paint, [rect(505, 446, 14, 4, '#C45A9C'), line(0, 500, 1024, 500, '#8E8638', 4)]];
    },
    build(b) {
      b.box(STONE, 2.0, 0.12, 1.4, 0, 0.06, 0)
        .box(STONE, 1.6, 0.12, 1.0, 0, 0.18, -0.05)
        .box(STONE, 1.3, 0.12, 0.7, 0, 0.3, -0.1);
      b.mural(1.05, 2.2, 0, 1.52, -0.18, { u0: 0.24, u1: 0.76, back: STONE });
      for (const s of [-1, 1])
        b.box(FRAME, 0.14, 2.5, 0.2, s * 0.66, 1.61, -0.14).box(GLOW, 0.03, 2.3, 0.03, s * 0.57, 1.55, -0.03);
      b.box(FRAME, 1.46, 0.16, 0.24, 0, 2.94, -0.14).box(PAINT, 0.5, 0.16, 0.06, 0, 3.12, -0.1);
      b.ball(TRIM, 0.05, 0.42, 1.4, -0.08).box(GLOW2, 1.2, 0.02, 0.03, 0, 0.37, 0.2);
      b.box(SOOT, 0.32, 0.03, 0.18, -0.72, 0.135, 0.5, [0, 0.3, 0]).box(
        SOOT,
        0.32,
        0.03,
        0.18,
        -0.6,
        0.135,
        0.32,
        [0, 0.22, 0],
      );
    },
  },
  /** The unit, taken apart on paper. Every part is numbered except one. */
  vellum_drafting_board: {
    cells: cells(PALE, '#A8162A', '#D41C34', '#1888B8', { [STONE]: '#E0E0DA', [TRIM]: '#C8A258' }),
    mural() {
      const ink = '#17181C';
      const paint = [rect(0, 0, 1024, 768, '#F4F4EF')];
      for (const i of range(52))
        paint.push(
          line(i * 20, 0, i * 20, 768, '#B9D2DE', i % 5 ? 0.8 : 2),
          line(0, i * 20, 1024, i * 20, '#B9D2DE', i % 5 ? 0.8 : 2),
        );
      const part = (x, y, w, h) =>
        `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="8" fill="#F4F4EF" stroke="${ink}" stroke-width="5"/>`;
      paint.push(
        line(512, 40, 512, 730, ink, 2, 0.6),
        ring(512, 96, 46, ink, 5),
        part(512, 220, 170, 130),
        part(512, 360, 130, 90),
      );
      for (const s of [-1, 1]) {
        paint.push(
          part(512 + s * 170, 210, 60, 60),
          part(512 + s * 250, 300, 46, 120),
          part(512 + s * 330, 420, 46, 110),
          part(512 + s * 60, 500, 58, 130),
          part(512 + s * 90, 660, 52, 120),
        );
        paint.push(
          stroke(
            [
              [512 + s * 90, 210],
              [512 + s * 170, 210],
              [512 + s * 250, 300],
              [512 + s * 330, 420],
            ],
            ink,
            2,
            0.6,
          ),
        );
        for (const [x, y] of [
          [170, 210],
          [250, 300],
          [330, 420],
          [90, 660],
        ])
          paint.push(
            line(512 + s * x, y, 512 + s * (x + 90), y - 60, ink, 2),
            ring(512 + s * (x + 102), y - 68, 14, ink, 3),
          );
      }
      const light = [
        ring(512, 220, 30, '#D41C34', 6),
        stroke(
          [
            [60, 700],
            [60, 60],
          ],
          '#1888B8',
          4,
        ),
        stroke(
          [
            [46, 60],
            [74, 60],
          ],
          '#1888B8',
          4,
        ),
        stroke(
          [
            [46, 700],
            [74, 700],
          ],
          '#1888B8',
          4,
        ),
      ];
      return [paint, light];
    },
    build(b) {
      plinth(b, 2.2, 1.2);
      b.mural(2.2, 1.65, 0, 2.05, 0, { r: [-0.3, 0, 0], back: STONE });
      for (const s of [-1, 1]) {
        b.rod(FRAME, [s * 0.85, 0.18, 0.4], [s * 0.7, 2.1, -0.12], 0.045).rod(
          FRAME,
          [s * 0.85, 0.18, -0.45],
          [s * 0.7, 1.7, -0.05],
          0.045,
        );
        b.cyl(TRIM, 0.08, 0.08, 0.1, s * 0.72, 1.95, -0.12, [0, 0, Math.PI / 2], 10);
      }
      b.rod(STEEL, [-0.85, 0.6, 0.12], [0.85, 0.6, 0.12], 0.035);
      b.box(PAINT, 2.2, 0.07, 0.1, 0, 1.75, 0.18, [-0.3, 0, 0])
        .rod(STEEL, [1.12, 2.9, -0.2], [0.45, 2.45, 0.24], 0.025)
        .rod(STEEL, [0.45, 2.45, 0.24], [0.2, 1.8, 0.3], 0.025);
      b.ball(TRIM, 0.05, 0.45, 2.45, 0.24)
        .ball(GLOW, 0.04, 0.2, 1.78, 0.3)
        .box(GLOW2, 1.9, 0.02, 0.04, 0, 0.21, 0.52);
    },
  },
  /** Frozen mid-fracture, gold in the cracks: somebody meant to repair it. */
  frost_fracture_cluster: {
    cells: cells(PALE, '#A87A20', '#E8B040', '#A8C4EC', { [STONE]: '#BAC6D8', [TRIM]: '#D8A030' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#C4CEDC')];
      const light = [];
      const col = range(9).map((i) =>
        range(7).map((k) => [
          i * 128 + (i % 8 ? (r() - 0.5) * 90 : 0),
          k * 128 + (k % 6 ? (r() - 0.5) * 90 : 0),
        ]),
      );
      const tones = ['#A9B8CE', '#D6DEE8', '#8EA4C4', '#E8EDF4', '#B8C6D8'];
      for (const i of range(8))
        for (const k of range(6)) {
          const [a, c, d, e] = [col[i][k], col[i + 1][k], col[i + 1][k + 1], col[i][k + 1]];
          paint.push(
            poly([a, c, d], tones[Math.floor(r() * 5)]),
            poly([a, d, e], tones[Math.floor(r() * 5)]),
          );
        }
      paint.push(unit(512, 640, 360, '#5B6E8C', 0.55));
      for (const k of [2, 4])
        light.push(
          stroke(
            range(9).map((i) => col[i][k]),
            '#E8B040',
            6,
          ),
        );
      light.push(
        stroke(
          range(7).map((k) => col[4][k]),
          '#E8B040',
          7,
        ),
        stroke([col[4][2], col[5][3], col[6][3], col[7][4]], '#F6D890', 4),
      );
      return [paint, light];
    },
    build(b, r) {
      plinth(b, 2.2, 1.1).mural(1.35, 1.75, 0, 1.12, 0, { u0: 0.2, u1: 0.8, back: STONE });
      const spear = (x, z, h, rad, tilt) => {
        // A six-sided crystal broken off at a slant, never a point.
        const m = pose(x, 0.18, z, [tilt[0], r() * 3, tilt[1]]);
        const slant = 0.9 + r() * 0.9;
        const body = new THREE.CylinderGeometry(rad * 0.8, rad * 1.1, h, 6, 1).toNonIndexed();
        const p = body.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const top = p.getY(i) > 0;
          p.setY(i, p.getY(i) + h / 2 + (top ? p.getX(i) * slant - rad * 0.8 * slant : 0));
        }
        body.computeVertexNormals();
        b.add(body, STONE, m);
        const cut = new THREE.CylinderGeometry(rad * 0.66, rad * 0.66, 0.012, 6).toNonIndexed();
        const q = cut.attributes.position;
        for (let i = 0; i < q.count; i++)
          q.setY(i, q.getY(i) + h + 0.008 + q.getX(i) * slant - rad * 0.8 * slant);
        cut.computeVertexNormals();
        b.add(cut, GLOW2, m);
      };
      spear(-0.78, -0.12, 2.1, 0.2, [0.06, 0.24]);
      spear(-0.35, -0.34, 3.05, 0.27, [-0.04, 0.1]);
      spear(0.12, -0.36, 2.5, 0.2, [-0.05, -0.12]);
      spear(0.62, -0.26, 1.5, 0.24, [0.05, -0.38]);
      spear(-0.95, 0.12, 1.0, 0.16, [0.1, 0.5]);
      for (const _ of range(6))
        spear(-1 + r() * 2, 0.22 + r() * 0.2, 0.3 + r() * 0.45, 0.07 + r() * 0.05, [0.2 * r(), 0.5 - r()]);
      b.rod(TRIM, [-0.7, 0.24, 0.1], [-0.05, 1.2, 0.07], 0.02)
        .rod(TRIM, [-0.05, 1.2, 0.07], [0.6, 1.95, 0.05], 0.02)
        .rod(GLOW, [-0.05, 1.2, 0.09], [0.25, 0.3, 0.09], 0.014);
    },
  },
  /** The net that caught the broadcast. It is still pulling. */
  web_tension_ring: {
    cells: cells(DARK, '#4C535E', '#F0F2F5', '#7E8896', { [STONE]: '#1E2126' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#0B0C0F')];
      const light = [];
      const rays = range(19).map((i) => (i / 19) * Math.PI * 2 + (r() - 0.5) * 0.2);
      const hub = [440, 350];
      for (const a of rays) paint.push(line(...hub, ...at(...hub, 900, a), '#8C95A2', 3));
      for (const k of range(9)) {
        const pts = rays.map((a) => at(...hub, 40 + k * k * 9 + r() * 14, a));
        paint.push(stroke([...pts, pts[0]], '#6C7480', 2.5));
      }
      for (const i of range(10))
        paint.push(
          poly(
            [
              at(...hub, 90 + i * 40, rays[i]),
              at(...hub, 190 + i * 40, rays[i]),
              at(...hub, 120 + i * 40, rays[i + 1]),
            ],
            i % 2 ? '#2A2E36' : '#AEB6C2',
            0.8,
          ),
        );
      light.push(
        disc(...hub, 14, '#F0F2F5'),
        stroke(
          [hub, at(...hub, 260, rays[3]), at(...hub, 330, rays[4]), at(...hub, 640, rays[4])],
          '#F0F2F5',
          5,
        ),
      );
      return [paint, light];
    },
    build(b, r) {
      plinth(b, 2.0, 0.9);
      const c = [0, 1.78, 0];
      b.torus(FRAME, 1.32, 0.07, ...c).torus(STEEL, 1.2, 0.02, 0, 1.78, 0.06);
      const pts = range(13).map((i) => (i / 13) * Math.PI * 2 + (r() - 0.5) * 0.18);
      for (const a of pts)
        b.rod(STEEL, [0.05, 1.86, 0], [Math.cos(a) * 1.28, 1.78 + Math.sin(a) * 1.28, 0], 0.012);
      for (const [i, k] of [
        [0, 0.95],
        [2, 0.8],
        [4, 1.0],
        [6, 0.85],
        [8, 0.95],
        [10, 0.8],
        [11, 1.05],
      ]) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % 13] + (i === 12 ? Math.PI * 2 : 0);
        const mid = [(Math.cos(p0) + Math.cos(p1)) * 0.35, (Math.sin(p0) + Math.sin(p1)) * 0.35];
        const corner = (a, rad) => [Math.cos(a) * rad - mid[0], Math.sin(a) * rad - mid[1]];
        b.shard(
          [corner(p0, 0.28), corner(p0, k), corner(p1, k + 0.12), corner(p1, 0.34)],
          mid[0],
          1.78 + mid[1],
          0.05,
          [0, 0, 0],
          [2.6, 2.6, 1.78],
        );
      }
      b.ball(GLOW, 0.09, 0.05, 1.86, 0.06).rod(GLOW2, [-0.9, 0.22, 0.36], [0.9, 0.22, 0.36], 0.016);
      for (const s of [-1, 1]) b.rod(FRAME, [s * 0.75, 0.18, 0.2], [s * 0.85, 0.78, 0], 0.06);
    },
  },
  /** A clock for a sky that is not there. The hands agree with each other, not with the time. */
  astrolabe_dial_stand: {
    cells: cells(DARK, '#8A5E22', '#E6ECF4', '#E09A3A', { [STONE]: '#1E2634', [TRIM]: '#C88A36' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#0A1020')];
      for (const _ of range(170))
        paint.push(disc(r() * 1024, r() * 768, 0.8 + r() * 2.4, '#C9D4E6', 0.35 + r() * 0.6));
      for (const i of range(7))
        paint.push(ring(512, 384, 70 + i * 46, i % 2 ? '#8898B0' : '#C88A36', i % 2 ? 2 : 4));
      for (const i of range(72))
        paint.push(
          line(
            ...at(512, 384, 346, (i / 72) * Math.PI * 2),
            ...at(512, 384, i % 6 ? 360 : 378, (i / 72) * Math.PI * 2),
            '#C88A36',
            3,
          ),
        );
      paint.push(ring(620, 330, 170, '#5A6C8C', 3), ring(430, 450, 120, '#5A6C8C', 3));
      const pts = [
        [230, 180],
        [330, 260],
        [470, 230],
        [590, 330],
        [720, 300],
        [810, 420],
      ];
      const light = [
        stroke(pts, '#E6ECF4', 2.5),
        ...pts.map(([x, y]) => disc(x, y, 8, '#E6ECF4')),
        stroke(
          [
            [512, 384],
            [512, 80],
          ],
          '#E09A3A',
          6,
        ),
        stroke(
          [
            [512, 384],
            [680, 520],
          ],
          '#E09A3A',
          9,
        ),
      ];
      return [paint, light];
    },
    build(b) {
      b.cyl(STONE, 0.95, 1.05, 0.16, 0, 0.08, 0, [0, 0, 0], 24).cyl(
        FRAME,
        0.4,
        0.62,
        0.5,
        0,
        0.41,
        0,
        [0, 0, 0],
        12,
      );
      b.mural(1.36, 1.02, 0, 1.75, 0);
      b.torus(TRIM, 1.05, 0.05, 0, 1.95, 0)
        .torus(STEEL, 1.18, 0.03, 0, 1.95, 0, [0.5, 0.35, 0])
        .torus(TRIM, 0.95, 0.025, 0, 1.95, 0, [1.25, 0, 0.3])
        .torus(GLOW, 1.12, 0.012, 0, 1.95, 0, [-0.5, 0.5, 0]);
      for (const i of range(12)) {
        const a = (i / 12) * Math.PI * 2;
        b.box(PAINT, 0.05, 0.16, 0.12, Math.cos(a) * 1.05, 1.95 + Math.sin(a) * 1.05, 0, [
          0,
          0,
          a - Math.PI / 2,
        ]);
      }
      b.rod(GLOW2, [0, 1.75, 0.07], [0.32, 1.42, 0.07], 0.022)
        .rod(GLOW2, [0, 1.75, 0.07], [0, 2.18, 0.07], 0.016)
        .ball(TRIM, 0.06, 0, 1.75, 0.07);
      b.rod(FRAME, [0, 0.6, -0.1], [0, 1.25, -0.08], 0.09).ball(GLOW, 0.06, 0.97, 2.62, 0.5);
    },
  },
  /** It grew towards the screens. The screens were off. */
  synaptic_trunk: {
    cells: cells(DARK, '#7A6748', '#E4C694', '#18C4D0', { [STONE]: '#332C2A' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#100E12')];
      const light = [];
      const grow = (x, y, a, len, w, depth) => {
        const [nx, ny] = at(x, y, len, a);
        paint.push(
          stroke(
            [[x, y], at(x, y, len * 0.5, a + (r() - 0.5) * 0.5), [nx, ny]],
            ['#4A4038', '#6E5E4C', '#968874', '#B8A484', '#E4C694'][4 - Math.min(4, depth)],
            w,
          ),
        );
        if (depth === 0) {
          light.push(disc(nx, ny, 5, r() > 0.75 ? '#18C4D0' : '#E4C694'));
          return;
        }
        for (const s of [-1, 1])
          grow(nx, ny, a + s * (0.3 + r() * 0.4), len * (0.66 + r() * 0.16), w * 0.66, depth - 1);
      };
      grow(300, 768, -1.45, 210, 26, 5);
      grow(760, 768, -1.75, 180, 22, 5);
      light.push(
        stroke(
          [
            [320, 420],
            [470, 330],
            [590, 380],
            [730, 400],
          ],
          '#18C4D0',
          4,
        ),
      );
      return [paint, light];
    },
    build(b, r) {
      plinth(b, 2.0, 1.0);
      const grow = (p, dir, len, rad, depth) => {
        const q = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
        if (q[1] > 3.12) q[1] = 3.12;
        b.rod(depth > 1 ? STONE : PAINT, p, q, rad, rad * 0.68, depth > 1 ? 7 : 5);
        if (depth === 0) {
          b.ball(r() > 0.65 ? GLOW2 : GLOW, 0.05, ...q);
          return;
        }
        for (const s of [-1, 1]) {
          const d = new THREE.Vector3(
            dir[0] + s * (0.35 + r() * 0.35),
            dir[1] + 0.1,
            dir[2] + (r() - 0.5) * 0.9,
          ).normalize();
          grow(q, d.toArray(), len * 0.7, rad * 0.62, depth - 1);
        }
      };
      grow([0, 0.18, -0.15], [0, 1, 0], 1.0, 0.24, 4);
      for (const a of range(5))
        b.rod(
          STONE,
          [0, 0.4, -0.15],
          [Math.cos(a * 1.3) * 0.75, 0.2, -0.15 + Math.sin(a * 1.3) * 0.3],
          0.1,
          0.03,
        );
      b.mural(0.95, 0.71, -0.62, 1.15, 0.36, { r: [0, 0.3, 0.05], u0: 0, u1: 0.62 }).mural(
        0.62,
        0.5,
        0.68,
        0.95,
        0.34,
        { r: [0, -0.35, -0.07], u0: 0.55, u1: 1 },
      );
      b.rod(FRAME, [-0.62, 1.5, 0.34], [-0.3, 1.75, -0.05], 0.02)
        .rod(FRAME, [0.68, 1.2, 0.32], [0.32, 1.7, -0.08], 0.02)
        .rod(FRAME, [-0.62, 0.18, 0.36], [-0.62, 0.8, 0.36], 0.03)
        .rod(FRAME, [0.68, 0.18, 0.34], [0.68, 0.72, 0.34], 0.03);
    },
  },
  /** Rain on a wall, a round hole where the sky should be, and one chair. Nobody has sat in it. */
  wet_room_chair: {
    cells: cells(DARK, '#6E1424', '#F5F5F7', '#FF2442', { [STONE]: '#24262B' }),
    mural(r) {
      const paint = [rect(0, 0, 1024, 768, '#0C0D10')];
      for (const _ of range(420)) {
        const x = r() * 1060 - 20;
        const y = r() * 768;
        const l = 20 + r() * 90;
        paint.push(line(x, y, x - l * 0.12, y + l, '#949AA4', 1 + r() * 1.6, 0.2 + r() * 0.55));
      }
      paint.push(disc(512, 290, 190, '#0C0D10'), rect(0, 640, 1024, 128, '#16181C'));
      for (const i of range(7))
        paint.push(
          `<ellipse cx="512" cy="690" rx="${60 + i * 62}" ry="${8 + i * 9}" fill="none" stroke="#5B616B" stroke-width="2"/>`,
        );
      const light = [disc(512, 290, 170, '#F5F5F7'), rect(500, 640, 24, 128, '#F5F5F7', 0.7)];
      paint.push(
        rect(478, 560, 68, 10, '#050506'),
        rect(478, 490, 10, 160, '#050506'),
        rect(536, 560, 10, 90, '#050506'),
      );
      return [paint, light];
    },
    build(b) {
      b.box(STONE, 2.5, 0.12, 1.6, 0, 0.06, 0).box(SOOT, 2.3, 0.02, 1.4, 0, 0.125, 0);
      b.mural(2.2, 1.65, 0, 2.18, -0.55)
        .box(STONE, 0.24, 2.98, 0.34, -1.24, 1.61, -0.55)
        .box(STONE, 0.24, 2.98, 0.34, 1.24, 1.61, -0.55)
        .box(FRAME, 2.7, 0.14, 0.4, 0, 3.13, -0.55)
        .box(STONE, 2.24, 1.2, 0.2, 0, 0.73, -0.55);
      for (const i of range(9))
        b.rod(STEEL, [-1.0 + i * 0.25, 3.06, -0.4], [-1.0 + i * 0.25, 2.98, -0.36], 0.025);
      b.box(PAINT, 0.5, 0.09, 0.48, 0, 0.6, 0.25).box(PAINT, 0.5, 0.62, 0.08, 0, 0.98, 0.03, [-0.1, 0, 0]);
      for (const [x, z] of [
        [-0.2, 0.06],
        [0.2, 0.06],
        [-0.2, 0.44],
        [0.2, 0.44],
      ])
        b.rod(FRAME, [x, 0.12, z], [x, 0.56, z], 0.025);
      b.torus(GLOW, 0.62, 0.012, 0, 0.145, 0.25, [Math.PI / 2, 0, 0]).box(
        GLOW2,
        0.06,
        0.02,
        0.2,
        0,
        0.145,
        0.75,
      );
    },
  },
};

// --- atlas ------------------------------------------------------------------------------------
const hexRgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const ROUGH = [0.72, 0.46, 0.86, 0.7, 0.4, 0.4, 0.38, 0.9];
const METAL = [0.35, 0.8, 0.05, 0.25, 0, 0, 0.82, 0.05];

async function atlas(id, design) {
  const r = rngFrom(`${id}.mural`);
  const [paint, light] = design.mural(r);
  const svg = (body, bg) =>
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${MURAL_H}"><rect width="100%" height="100%" fill="${bg}"/>${body.join('')}</svg>`,
    );
  const raw = (body, bg) => sharp(svg(body, bg)).removeAlpha().raw().toBuffer();
  const [picture, glow] = await Promise.all([raw([...paint, ...light], '#000'), raw(light, '#000')]);
  const base = Buffer.alloc(SIZE * SIZE * 3);
  const mr = Buffer.alloc(SIZE * SIZE * 3);
  const em = Buffer.alloc(SIZE * SIZE * 3);
  const grime = rngFrom(`${id}.grime`);
  const coarse = Float32Array.from({ length: 128 * 128 }, () => grime());
  for (const y of range(SIZE))
    for (const x of range(SIZE)) {
      const i = (y * SIZE + x) * 3;
      const patch = coarse[(y >> 3) * 128 + (x >> 3)];
      const grain = grime() - 0.5;
      if (y < MURAL_H) {
        // Old print on metal: light grain, and worn patches where the panel shows through.
        const wear = patch > 0.982 ? 0.84 : 1;
        for (const k of range(3)) {
          base[i + k] = Math.max(0, Math.min(255, picture[i + k] * wear + grain * 9));
          em[i + k] = glow[i + k] * (wear < 1 ? 0.45 : 1);
        }
        mr[i + 1] = (wear < 1 ? 0.5 : 0.62) * 255;
        mr[i + 2] = (wear < 1 ? 0.5 : 0.08) * 255;
      } else {
        const cell = Math.floor(x / CELL_W);
        const rgb = hexRgb(design.cells[cell]);
        const lit = cell === GLOW || cell === GLOW2;
        const streak = coarse[(x >> 2) % 128] - 0.5;
        const shade = lit ? 1 : 1 + grain * 0.12 + (patch - 0.5) * 0.24 + streak * 0.12;
        for (const k of range(3)) {
          base[i + k] = Math.max(0, Math.min(255, rgb[k] * shade));
          em[i + k] = lit ? rgb[k] : 0;
        }
        mr[i + 1] = Math.min(255, (ROUGH[cell] + (lit ? 0 : (patch - 0.5) * 0.2)) * 255);
        mr[i + 2] = METAL[cell] * 255;
      }
    }
  const webp = (buf, size, quality) =>
    sharp(buf, { raw: { width: SIZE, height: SIZE, channels: 3 } })
      .resize(size, size)
      .webp({ quality, effort: 6 })
      .toBuffer();
  return { base: await webp(base, SIZE, 82), mr: await webp(mr, 256, 80), em: await webp(em, 512, 82) };
}

// --- export -----------------------------------------------------------------------------------
async function forge(id, design, tmp) {
  const b = new Build();
  design.build(b, rngFrom(`${id}.build`));
  for (const g of b.parts)
    for (const name of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  const geo = mergeGeometries(b.parts, false);
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  geo.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  const tris = geo.attributes.position.count / 3;
  if (tris > MAX_TRIS) throw new Error(`${id}: ${tris} triangles, the limit is ${MAX_TRIS}`);

  const tex = await atlas(id, design);
  const { KHRMaterialsEmissiveStrength, EXTTextureWebP } = await import('@gltf-transform/extensions');
  const doc = new Document();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const buffer = doc.createBuffer();
  const texture = (name, image) => doc.createTexture(name).setImage(image).setMimeType('image/webp');
  const material = doc
    .createMaterial(`${id}_atlas`)
    .setBaseColorTexture(texture(`${id}_color`, tex.base))
    .setMetallicRoughnessTexture(texture(`${id}_mr`, tex.mr))
    .setRoughnessFactor(1)
    .setMetallicFactor(1)
    .setEmissiveTexture(texture(`${id}_emissive`, tex.em))
    .setEmissiveFactor([1, 1, 1])
    .setExtension(
      'KHR_materials_emissive_strength',
      doc
        .createExtension(KHRMaterialsEmissiveStrength)
        .createEmissiveStrength()
        .setEmissiveStrength(EMISSIVE_STRENGTH),
    );
  const accessor = (type, array) =>
    doc.createAccessor().setType(type).setArray(new Float32Array(array)).setBuffer(buffer);
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', geo.attributes.position.array))
    .setAttribute('NORMAL', accessor('VEC3', geo.attributes.normal.array))
    .setAttribute('TEXCOORD_0', accessor('VEC2', geo.attributes.uv.array))
    .setMaterial(material);
  doc.createScene(id).addChild(doc.createNode(id).setMesh(doc.createMesh(id).addPrimitive(prim)));
  await doc.transform(weld());

  const rawPath = path.join(tmp, `${id}.glb`);
  const outPath = path.join(OUT, `${id}.glb`);
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  await new NodeIO().registerExtensions(ALL_EXTENSIONS).write(rawPath, doc);
  execFileSync(CLI, ['meshopt', rawPath, outPath], { stdio: 'pipe' });
  const report = execFileSync(CLI, ['validate', outPath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (!/No errors found/.test(report)) throw new Error(`${id} is not valid glTF:\n${report}`);
  console.log(
    `${id}  ${tris} tris  ${(fs.statSync(outPath).size / 1024).toFixed(0)} KB  ${f(max.x - min.x)} x ${f(max.y - min.y)} x ${f(max.z - min.z)} m`,
  );
}

const wanted = process.argv.slice(2);
const unknown = wanted.filter((id) => !(id in DESIGNS));
if (unknown.length) throw new Error(`unknown landmark: ${unknown.join(', ')}`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-landmarks-'));
try {
  for (const [id, design] of Object.entries(DESIGNS))
    if (!wanted.length || wanted.includes(id)) await forge(id, design, tmp);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
