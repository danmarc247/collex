/**
 * Code-built costume gear per role: backpacks, antennas, shoulder plates, visors, lanyards with
 * badges, riot shields, hood cabling, numbered bibs. Every piece is rigid on one bone and is baked
 * into the role's merged skinned mesh (rig.ts), so gear costs no extra draw call.
 *
 * Pieces are authored in "figure metres": the T-pose model space of the source figure scaled so
 * the figure is PLAYER_HEIGHT tall (y up from the feet, +z forward, +x the figure's left).
 * Anchors (bone positions) and body extents come from the figure itself, so the same recipe fits
 * every source mesh.
 *
 * Surface flags (prop-geo SURF) give gear its own roughness, metal and light behaviour. Bib digit
 * segments use flags BIB_SEG + digit * 10 + segment: the actor material lights them per figure
 * from a seed, so every crash-test extra wears its own number.
 */
import { GeoBuilder, SURF } from './prop-geo';
import type { Role } from './roles';

/** Bib digit segment flags: BIB_SEG + digit (0 tens, 1 ones) * 10 + segment (0..6, a..g). */
export const BIB_SEG = 20;

export type V = readonly [number, number, number];

/** Bone positions and body extents of one figure in figure metres. */
export interface Fig {
  bone: Record<string, V>;
  torso: { xr: number; zf: number; zb: number; y0: number; y1: number };
  head: { xr: number; zf: number; zb: number; y0: number; y1: number };
}

export interface GearPiece {
  bone: string;
  b: GeoBuilder;
}

const C = {
  black: 0x0b0c0e,
  gun: 0x23272d,
  steel: 0x3a4048,
  coat: 0x101317,
  rubber: 0x141416,
  canvas: 0x34322c,
  paper: 0xd4cfc2,
  yellow: 0xd8a514,
  cyan: 0x18e0d0,
  amber: 0xffb347,
  magenta: 0xff2e88,
  crimson: 0xd1123f,
  uv: 0x7a3cff,
  ochre: 0xc8922a,
  navy: 0x121a2c,
  tape: 0x1a1a1c,
  white: 0xe8eef2,
} as const;

function bone(f: Fig, name: string): V {
  return f.bone[name] ?? [0, 0, 0];
}

function add(a: V, x: number, y: number, z: number): [number, number, number] {
  return [a[0] + x, a[1] + y, a[2] + z];
}

/** Eye height on the (chibi) head. */
function eyeY(f: Fig): number {
  return f.head.y0 + (f.head.y1 - f.head.y0) * 0.36;
}

/** Lanyard from both shoulders to a badge on the chest. */
function lanyard(f: Fig, strap: number, card: number, stripe: number): GearPiece {
  const b = new GeoBuilder();
  const t = f.torso;
  const y = t.y1 - 0.02;
  const by = (t.y0 + t.y1) * 0.5 + 0.05;
  const z = t.zf + 0.012;
  b.tube(
    [
      [0.1, y, z - 0.03],
      [0.06, (y + by) * 0.5, z],
      [0.02, by + 0.06, z + 0.005],
    ],
    0.008,
    4,
    strap,
    0,
    SURF.rubber,
    3,
  );
  b.tube(
    [
      [-0.1, y, z - 0.03],
      [-0.04, (y + by) * 0.5, z],
      [0.01, by + 0.06, z + 0.005],
    ],
    0.008,
    4,
    strap,
    0,
    SURF.rubber,
    3,
  );
  b.cbox(0.085, 0.115, 0.012, 0.004, card, 0, { p: [0.015, by, z + 0.01] });
  b.box(0.07, 0.018, 0.004, stripe, 2.2, { p: [0.015, by + 0.035, z + 0.018] }, SURF.flicker);
  b.box(0.035, 0.04, 0.004, 0x2a2e34, 0, { p: [0.0, by - 0.015, z + 0.018] });
  return { bone: 'chest', b };
}

/** Belt around the waist with a buckle light. */
function belt(f: Fig, col: number, light: number): GeoBuilder {
  const b = new GeoBuilder();
  const t = f.torso;
  const y = t.y0 + 0.05;
  const zr = (t.zf - t.zb) * 0.5;
  const zc = (t.zf + t.zb) * 0.5;
  b.torus(
    t.xr * 0.92,
    0.03,
    14,
    col,
    0,
    { p: [0, y, zc], r: [Math.PI / 2, 0, 0], s: [1, zr / (t.xr * 0.92), 1] },
    SURF.rubber,
  );
  b.cbox(0.08, 0.06, 0.03, 0.008, C.steel, 0, { p: [0, y, t.zf + 0.02] }, SURF.metal);
  b.box(0.04, 0.012, 0.01, light, 2.5, { p: [0, y, t.zf + 0.036] }, SURF.blink);
  return b;
}

/** Curved band around the head at height y (visor, goggles strap). */
function headBand(
  b: GeoBuilder,
  f: Fig,
  y: number,
  h: number,
  grow: number,
  hex: number,
  glow: number,
  flag: number,
  t0 = -Math.PI,
  tl = Math.PI * 2,
): void {
  const hd = f.head;
  const r = hd.xr * grow;
  const zc = (hd.zf + hd.zb) * 0.5;
  const sz = ((hd.zf - hd.zb) * 0.5 * grow) / r;
  b.arc(r, h, 14, t0, tl, hex, glow, { p: [0, y, zc], s: [1, 1, sz] }, flag);
}

/** A crash-test target disc (alternating quarters) facing local +x at p, radius r. */
function targetDisc(b: GeoBuilder, p: V, r: number, side: number): void {
  for (let q = 0; q < 4; q++) {
    b.arc(
      r,
      0.012,
      3,
      (q * Math.PI) / 2,
      Math.PI / 2,
      q % 2 ? C.black : C.yellow,
      0,
      {
        p: [p[0], p[1], p[2]],
        r: [0, 0, (side * Math.PI) / 2],
      },
      SURF.paint,
      false,
    );
  }
}

/** Seven-segment digit (segments flagged for the material) on a plane facing +z (or -z). */
function digit(b: GeoBuilder, cx: number, cy: number, z: number, w: number, h: number, d: number): void {
  const t = w * 0.22;
  const hw = w / 2;
  const hh = h / 2;
  // a top, b top-right, c bottom-right, d bottom, e bottom-left, f top-left, g middle
  const segs: [number, number, number, number][] = [
    [0, hh - t / 2, w - t, t],
    [hw - t / 2, hh / 2, t, hh - t / 2],
    [hw - t / 2, -hh / 2, t, hh - t / 2],
    [0, -hh + t / 2, w - t, t],
    [-hw + t / 2, -hh / 2, t, hh - t / 2],
    [-hw + t / 2, hh / 2, t, hh - t / 2],
    [0, 0, w - t, t],
  ];
  segs.forEach(([x, y, sw, sh], i) => {
    b.box(sw, sh, 0.004, C.black, 0, { p: [cx + x, cy + y, z] }, BIB_SEG + d * 10 + i);
  });
}

/** Numbered bib plate on the chest (front, or back when `back`). */
function bib(f: Fig, back: boolean): GeoBuilder {
  const b = new GeoBuilder();
  const t = f.torso;
  const s = back ? -1 : 1;
  const z = (back ? t.zb : t.zf) + s * 0.012;
  const y = t.y0 + (t.y1 - t.y0) * 0.55;
  const w = t.xr * 1.3;
  const h = (t.y1 - t.y0) * 0.5;
  b.cbox(w, h, 0.012, 0.006, C.paper, 0, { p: [0, y, z] });
  b.box(w * 1.02, 0.02, 0.014, C.crimson, 0, { p: [0, y + h / 2 - 0.02, z] });
  const dz = z + s * 0.008;
  const dw = w * 0.3;
  const dh = h * 0.6;
  const flip = back ? -1 : 1;
  digit(b, -dw * 0.62 * flip, y - 0.02, dz, dw, dh, 0);
  digit(b, dw * 0.62 * flip, y - 0.02, dz, dw, dh, 1);
  return b;
}

function player(f: Fig): GearPiece[] {
  const t = f.torso;
  const chest = bone(f, 'chest');
  const out: GearPiece[] = [];
  // High coat collar with a cyan trim line.
  const col = new GeoBuilder();
  const zc = (t.zf + t.zb) * 0.5;
  const zr = (t.zf - t.zb) * 0.5;
  col.arc(t.xr * 0.7, 0.14, 14, Math.PI * 0.35, Math.PI * 1.3, C.coat, 0, {
    p: [0, t.y1 - 0.02, zc],
    s: [1, 1, (zr * 0.85) / (t.xr * 0.7)],
  });
  col.arc(
    t.xr * 0.72,
    0.012,
    14,
    Math.PI * 0.35,
    Math.PI * 1.3,
    C.cyan,
    3,
    {
      p: [0, t.y1 + 0.05, zc],
      s: [1, 1, (zr * 0.85) / (t.xr * 0.72)],
    },
    SURF.flicker,
  );
  // Back unit: battery pack with status lights, seam strip and an antenna whip.
  const by = chest[1] + 0.02;
  const bz = t.zb - 0.06;
  col.cbox(0.34, 0.36, 0.13, 0.025, C.gun, 0, { p: [0, by, bz] });
  col.cbox(0.28, 0.08, 0.06, 0.012, C.black, 0, { p: [0, by - 0.2, bz + 0.01] }, SURF.rubber);
  col.box(0.012, 0.3, 0.012, C.cyan, 3.5, { p: [0.1, by, bz - 0.068] }, SURF.flicker);
  for (let i = 0; i < 3; i++)
    col.box(
      0.035,
      0.018,
      0.01,
      i === 0 ? C.amber : C.cyan,
      3,
      { p: [-0.08, by + 0.1 - i * 0.04, bz - 0.068] },
      SURF.blink,
    );
  col.box(0.3, 0.012, 0.135, C.steel, 0, { p: [0, by + 0.12, bz] }, SURF.metal);
  col.cyl(
    0.006,
    0.008,
    0.62,
    4,
    C.steel,
    0,
    { p: [0.12, by + 0.48, bz - 0.02], r: [-0.18, 0, 0.12] },
    SURF.metal,
  );
  col.sphere(0.018, 6, C.cyan, 5, { p: [0.16, by + 0.78, bz - 0.075] }, SURF.blink);
  col.tube(
    [
      [-0.12, by + 0.15, bz + 0.05],
      [-0.2, by + 0.2, t.zb + 0.04],
      [-0.22, t.y1 - 0.02, (t.zb + t.zf) * 0.5],
    ],
    0.014,
    5,
    C.rubber,
    0,
    SURF.rubber,
  );
  out.push({ bone: 'chest', b: col });
  // Left pauldron with a cyan edge strip.
  const ua = bone(f, 'upperarml');
  const pa = new GeoBuilder();
  pa.cbox(0.2, 0.07, 0.24, 0.025, C.gun, 0, { p: add(ua, 0.08, 0.1, 0), r: [0, 0, -0.35] });
  pa.box(0.16, 0.012, 0.012, C.cyan, 3, { p: add(ua, 0.08, 0.1, 0.125), r: [0, 0, -0.35] }, SURF.flicker);
  out.push({ bone: 'upperarml', b: pa });
  // Visor across the hood and a lanyard badge.
  const v = new GeoBuilder();
  const ey = eyeY(f);
  headBand(v, f, ey, 0.06, 1.03, C.cyan, 1.8, SURF.flicker, -0.85, 1.7);
  headBand(v, f, ey + 0.06, 0.03, 1.04, C.black, 0, SURF.rubber, -0.95, 1.9);
  headBand(v, f, ey - 0.055, 0.02, 1.035, C.steel, 0, SURF.metal, -0.95, 1.9);
  // Crown seam over the hood, front to back: the line that finds K-04 from above.
  const hd = f.head;
  const rz = (hd.zf - hd.zb) * 0.5 * 1.02;
  const ry = (hd.y1 - hd.y0) * 0.5 * 1.01;
  const cy = (hd.y0 + hd.y1) * 0.5;
  v.torus(
    rz,
    0.012,
    20,
    C.cyan,
    2.2,
    { p: [0.0, cy, (hd.zf + hd.zb) * 0.5], r: [0, Math.PI / 2, 0], s: [1, ry / rz, 1] },
    SURF.flicker,
    Math.PI * 0.9,
  );
  out.push({ bone: 'head', b: v });
  out.push(lanyard(f, C.cyan, C.white, C.cyan));
  out.push({ bone: 'hips', b: belt(f, C.rubber, C.cyan) });
  return out;
}

function standin(f: Fig): GearPiece[] {
  const out: GearPiece[] = [];
  const front = bib(f, false);
  front.merge(bib(f, true));
  out.push({ bone: 'chest', b: front });
  for (const [name, s] of [
    ['upperarml', 1],
    ['upperarmr', -1],
  ] as const) {
    const a = bone(f, name);
    const d = new GeoBuilder();
    targetDisc(d, add(a, s * 0.07, 0.105, 0), 0.075, 0);
    out.push({ bone: name, b: d });
  }
  const tag = new GeoBuilder();
  const t = f.torso;
  tag.box(0.06, 0.09, 0.006, C.yellow, 0, { p: [t.xr * 0.8, t.y0 - 0.02, t.zf - 0.04], r: [0, 0.5, 0.2] });
  tag.box(0.05, 0.012, 0.008, C.black, 0, { p: [t.xr * 0.8, t.y0, t.zf - 0.035], r: [0, 0.5, 0.2] });
  tag.merge(belt(f, C.canvas, C.amber));
  out.push({ bone: 'hips', b: tag });
  return out;
}

function runner(f: Fig): GearPiece[] {
  const out: GearPiece[] = [];
  const t = f.torso;
  const ey = eyeY(f);
  const g = new GeoBuilder();
  headBand(g, f, ey, 0.05, 1.02, C.rubber, 0, SURF.rubber);
  const hz = f.head.zf + 0.01;
  for (const s of [-1, 1]) {
    g.cyl(0.07, 0.075, 0.06, 8, C.black, 0, { p: [s * 0.13, ey, hz], r: [Math.PI / 2, 0, 0] });
    g.cyl(
      0.055,
      0.055,
      0.01,
      8,
      C.magenta,
      3.5,
      { p: [s * 0.13, ey, hz + 0.032], r: [Math.PI / 2, 0, 0] },
      SURF.flicker,
    );
  }
  out.push({ bone: 'head', b: g });
  const p = new GeoBuilder();
  const by = (t.y0 + t.y1) * 0.55;
  p.cbox(0.2, 0.42, 0.08, 0.02, C.black, 0, { p: [0, by, t.zb - 0.04], r: [0, 0, 0.4] });
  p.box(0.012, 0.36, 0.012, C.magenta, 3.5, { p: [0.0, by, t.zb - 0.085], r: [0, 0, 0.4] }, SURF.flicker);
  p.cyl(0.006, 0.006, 0.4, 4, C.steel, 0, { p: [-0.12, by + 0.36, t.zb - 0.05], r: [0, 0, 0.3] }, SURF.metal);
  p.sphere(0.016, 6, C.magenta, 4, { p: [-0.18, by + 0.55, t.zb - 0.05] }, SURF.blink);
  out.push({ bone: 'chest', b: p });
  for (const name of ['lowerlegl', 'lowerlegr'] as const) {
    const k = bone(f, name);
    const kb = new GeoBuilder();
    kb.cbox(0.13, 0.13, 0.06, 0.02, C.gun, 0, { p: add(k, 0, 0.03, 0.11) });
    kb.box(0.08, 0.012, 0.01, C.magenta, 2.5, { p: add(k, 0, 0.03, 0.143) }, SURF.flicker);
    out.push({ bone: name, b: kb });
  }
  return out;
}

function riotShield(b: GeoBuilder, at: V): void {
  const [x, y, z] = at;
  // Long axis along local x (the forearm), face toward +z.
  b.cbox(0.82, 0.52, 0.04, 0.02, C.navy, 0, { p: [x, y, z] });
  b.cbox(0.84, 0.54, 0.02, 0.008, C.steel, 0, { p: [x, y, z - 0.02] }, SURF.metal);
  b.box(0.34, 0.06, 0.02, C.black, 0, { p: [x - 0.1, y, z + 0.024] }, SURF.lens);
  b.box(0.3, 0.012, 0.01, C.amber, 2, { p: [x - 0.1, y, z + 0.036] }, SURF.flicker);
  // Hazard stripes along the lower edge (far end of the forearm).
  for (let i = 0; i < 6; i++) {
    b.box(0.05, 0.5, 0.008, i % 2 ? C.black : C.amber, i % 2 ? 0 : 0.6, {
      p: [x + 0.3 + (i - 2.5) * 0.004, y + (i - 2.5) * 0.085, z + 0.024],
      r: [0, 0, 0.5],
      s: [1, 0.18, 1],
    });
  }
  b.sphere(0.025, 6, C.amber, 4, { p: [x - 0.36, y + 0.21, z + 0.03] }, SURF.blink);
  b.sphere(0.025, 6, C.amber, 4, { p: [x - 0.36, y - 0.21, z + 0.03] }, SURF.blink);
}

function armour(f: Fig, trim: number, plate: number, big: number): GearPiece[] {
  const out: GearPiece[] = [];
  const t = f.torso;
  for (const [name, s] of [
    ['upperarml', 1],
    ['upperarmr', -1],
  ] as const) {
    const a = bone(f, name);
    const p = new GeoBuilder();
    p.cbox(0.24 * big, 0.1 * big, 0.3 * big, 0.03, plate, 0, {
      p: add(a, s * 0.08, 0.11, 0),
      r: [0, 0, s * -0.3],
    });
    p.cbox(0.2 * big, 0.06 * big, 0.26 * big, 0.02, plate, 0, {
      p: add(a, s * 0.13, 0.05, 0),
      r: [0, 0, s * -0.55],
    });
    p.box(
      0.012,
      0.012,
      0.26 * big,
      trim,
      3,
      { p: add(a, s * 0.19 * big, 0.1, 0), r: [0, 0, s * -0.3] },
      SURF.flicker,
    );
    out.push({ bone: name, b: p });
  }
  const c = new GeoBuilder();
  const cy = t.y0 + (t.y1 - t.y0) * 0.6;
  c.cbox(t.xr * 1.4, (t.y1 - t.y0) * 0.45, 0.07, 0.03, plate, 0, { p: [0, cy, t.zf + 0.01] });
  c.cbox(t.xr * 1.2, (t.y1 - t.y0) * 0.2, 0.06, 0.02, plate, 0, { p: [0, cy - (t.y1 - t.y0) * 0.3, t.zf] });
  c.box(0.05, 0.05, 0.01, trim, 4, { p: [t.xr * 0.4, cy + 0.05, t.zf + 0.05] }, SURF.blink);
  c.box(t.xr * 1.1, 0.012, 0.01, trim, 2.4, { p: [0, cy - 0.06, t.zf + 0.05] }, SURF.flicker);
  c.cbox(t.xr * 1.3, (t.y1 - t.y0) * 0.5, 0.08, 0.03, plate, 0, { p: [0, cy, t.zb - 0.02] });
  out.push({ bone: 'chest', b: c });
  return out;
}

function helmetVisor(f: Fig, trim: number, crest: number): GearPiece {
  const h = new GeoBuilder();
  const ey = eyeY(f);
  headBand(h, f, ey, 0.06, 1.035, trim, 3, SURF.flicker, -0.8, 1.6);
  headBand(h, f, ey + 0.07, 0.07, 1.05, C.navy, 0, SURF.paint, -1.1, 2.2);
  const hd = f.head;
  h.cbox(0.07, 0.08 * crest, (hd.zf - hd.zb) * 0.85, 0.02, C.gun, 0, {
    p: [0, hd.y1 - 0.06, (hd.zf + hd.zb) * 0.5],
  });
  h.box(
    0.02,
    0.02,
    (hd.zf - hd.zb) * 0.6,
    trim,
    2.5,
    { p: [0, hd.y1 + 0.04 * crest, (hd.zf + hd.zb) * 0.5] },
    SURF.flicker,
  );
  return { bone: 'head', b: h };
}

function enforcer(f: Fig): GearPiece[] {
  const out = armour(f, C.amber, C.navy, 1);
  out.push(helmetVisor(f, C.amber, 1));
  const la = bone(f, 'lowerarml');
  const s = new GeoBuilder();
  riotShield(s, add(la, 0.12, 0, 0.17));
  out.push({ bone: 'lowerarml', b: s });
  return out;
}

function understudy(f: Fig): GearPiece[] {
  const out = armour(f, C.crimson, 0x2a2c30, 1.35);
  out.push(helmetVisor(f, C.crimson, 2.2));
  // Back-mounted stage spotlight with a crimson lens: the understudy brings its own key light.
  const t = f.torso;
  const sp = new GeoBuilder();
  const y = t.y1 + 0.1;
  const z = t.zb - 0.12;
  sp.cyl(0.12, 0.15, 0.28, 10, C.black, 0, { p: [0.12, y, z], r: [0.9, 0, 0.3] });
  sp.cyl(
    0.11,
    0.11,
    0.01,
    10,
    C.crimson,
    4,
    { p: [0.16, y + 0.1, z + 0.08], r: [0.9, 0, 0.3] },
    SURF.flicker,
  );
  sp.box(0.03, 0.3, 0.03, C.steel, 0, { p: [0.08, y - 0.15, z + 0.04] }, SURF.metal);
  sp.cbox(0.3, 0.24, 0.1, 0.02, C.gun, 0, { p: [0, (t.y0 + t.y1) * 0.5, t.zb - 0.08] });
  out.push({ bone: 'chest', b: sp });
  return out;
}

function heretic(f: Fig): GearPiece[] {
  const out: GearPiece[] = [];
  const t = f.torso;
  const hd = f.head;
  const ey = eyeY(f);
  const h = new GeoBuilder();
  // Optics and a respirator under the hood.
  for (const s of [-1, 1]) {
    h.cyl(0.05, 0.06, 0.05, 8, C.black, 0, { p: [s * 0.12, ey, hd.zf + 0.005], r: [Math.PI / 2, 0, 0] });
    h.dome(0.042, 8, C.uv, 4, { p: [s * 0.12, ey, hd.zf + 0.03], r: [Math.PI / 2, 0, 0] }, SURF.flicker);
    h.cyl(0.05, 0.05, 0.08, 8, 0x2a2418, 0, {
      p: [s * 0.14, ey - 0.16, hd.zf - 0.03],
      r: [Math.PI / 2, 0, s * 0.5],
    });
    h.cyl(0.052, 0.052, 0.012, 8, C.uv, 1.5, {
      p: [s * 0.16, ey - 0.16, hd.zf + 0.01],
      r: [Math.PI / 2, 0, s * 0.5],
    });
  }
  // Cabling from the back of the hood.
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.1;
    h.tube(
      [
        [x, ey + 0.1, hd.zb + 0.02],
        [x * 1.3, ey - 0.08, hd.zb - 0.06],
        [x * 1.2, hd.y0 - 0.05, t.zb - 0.06],
      ],
      0.018,
      6,
      i === 1 ? 0x2a1a40 : C.rubber,
      i === 1 ? 0.8 : 0,
      SURF.rubber,
    );
  }
  out.push({ bone: 'head', b: h });
  const p = new GeoBuilder();
  const by = (t.y0 + t.y1) * 0.55;
  for (const s of [-1, 1]) {
    p.cyl(0.08, 0.08, 0.34, 10, 0x3a2a14, 0, { p: [s * 0.1, by, t.zb - 0.08] });
    p.cyl(0.082, 0.082, 0.03, 10, C.uv, 3.2, { p: [s * 0.1, by + 0.06, t.zb - 0.08] }, SURF.flicker);
    p.cyl(0.05, 0.05, 0.04, 8, C.steel, 0, { p: [s * 0.1, by + 0.19, t.zb - 0.08] }, SURF.metal);
  }
  p.box(0.3, 0.05, 0.04, C.black, 0, { p: [0, by - 0.1, t.zb - 0.05] }, SURF.rubber);
  out.push({ bone: 'chest', b: p });
  return out;
}

function merchant(f: Fig): GearPiece[] {
  const t = f.torso;
  const a = new GeoBuilder();
  a.cbox(
    t.xr * 1.5,
    (t.y1 - t.y0) * 0.7,
    0.02,
    0.008,
    0x4a3a22,
    0,
    { p: [0, t.y0 + (t.y1 - t.y0) * 0.38, t.zf + 0.01] },
    SURF.rubber,
  );
  a.box(t.xr * 0.6, 0.08, 0.025, 0x2a2014, 0, { p: [0, t.y0 + 0.12, t.zf + 0.025] });
  a.merge(belt(f, C.rubber, C.amber));
  a.cbox(0.14, 0.1, 0.1, 0.012, C.steel, 0, { p: [t.xr * 0.95, t.y0 + 0.02, 0], r: [0, 0.2, 0] }, SURF.metal);
  a.box(
    0.06,
    0.012,
    0.01,
    C.amber,
    3,
    { p: [t.xr * 0.95 + 0.01, t.y0 + 0.05, 0.055], r: [0, 0.2, 0] },
    SURF.blink,
  );
  const v = new GeoBuilder();
  const hd = f.head;
  v.arc(hd.xr * 1.0, 0.02, 10, -0.7, 1.4, 0x1c3a2c, 0, {
    p: [0, hd.y0 + (hd.y1 - hd.y0) * 0.58, (hd.zf + hd.zb) * 0.5 + 0.04],
    s: [1, 1, 1.25],
  });
  return [{ bone: 'hips', b: a }, lanyard(f, C.amber, C.paper, C.amber), { bone: 'head', b: v }];
}

function gaffer(f: Fig): GearPiece[] {
  const t = f.torso;
  const b = belt(f, C.canvas, C.cyan);
  for (const s of [-1, 1])
    b.cbox(0.1, 0.12, 0.08, 0.015, C.canvas, 0, { p: [s * t.xr * 0.85, t.y0, t.zf - 0.04] }, SURF.rubber);
  b.torus(
    0.06,
    0.03,
    10,
    0x8a8e94,
    0,
    { p: [-t.xr * 0.9, t.y0 - 0.02, t.zb + 0.06], r: [0, Math.PI / 2, 0] },
    SURF.rubber,
  );
  const c = new GeoBuilder();
  const zc = (t.zf + t.zb) * 0.5;
  c.torus(
    t.xr * 0.95,
    0.025,
    16,
    0x1e2a1e,
    0,
    { p: [0, (t.y0 + t.y1) * 0.55, zc], r: [Math.PI / 2, 0.7, 0], s: [1, 0.9, 1] },
    SURF.rubber,
  );
  c.torus(
    t.xr * 0.9,
    0.02,
    16,
    C.amber,
    0.4,
    { p: [0.02, (t.y0 + t.y1) * 0.55, zc], r: [Math.PI / 2, 0.65, 0], s: [1, 0.9, 1] },
    SURF.rubber,
  );
  const h = new GeoBuilder();
  const hd = f.head;
  const hy = hd.y0 + (hd.y1 - hd.y0) * 0.62;
  headBand(h, f, hy, 0.04, 1.02, C.rubber, 0, SURF.rubber);
  h.cyl(0.05, 0.06, 0.07, 8, C.gun, 0, { p: [0, hy, hd.zf + 0.02], r: [Math.PI / 2, 0, 0] });
  h.cyl(
    0.045,
    0.045,
    0.01,
    8,
    0xfff4d8,
    5,
    { p: [0, hy, hd.zf + 0.058], r: [Math.PI / 2, 0, 0] },
    SURF.flicker,
  );
  return [
    { bone: 'hips', b },
    { bone: 'chest', b: c },
    { bone: 'head', b: h },
  ];
}

function supervisor(f: Fig): GearPiece[] {
  const hd = f.head;
  const h = new GeoBuilder();
  const zc = (hd.zf + hd.zb) * 0.5;
  h.torus(
    hd.xr * 1.02,
    0.018,
    12,
    C.black,
    0,
    { p: [0, hd.y0 + (hd.y1 - hd.y0) * 0.5, zc], r: [0, 0, 0], s: [1, 1.1, 1] },
    SURF.rubber,
    Math.PI,
  );
  const ey = eyeY(f);
  for (const s of [-1, 1])
    h.cyl(0.07, 0.07, 0.05, 10, C.gun, 0, { p: [s * hd.xr * 1.02, ey, zc], r: [0, 0, Math.PI / 2] });
  h.tube(
    [
      [-hd.xr * 1.03, ey - 0.02, zc + 0.02],
      [-hd.xr * 0.8, ey - 0.15, hd.zf - 0.05],
      [-0.08, ey - 0.2, hd.zf + 0.04],
    ],
    0.01,
    5,
    C.black,
    0,
    SURF.rubber,
    3,
  );
  h.sphere(0.022, 6, C.magenta, 3.5, { p: [-0.08, ey - 0.2, hd.zf + 0.05] }, SURF.blink);
  const hs = bone(f, 'handslotl');
  const c = new GeoBuilder();
  c.cbox(0.05, 0.3, 0.22, 0.008, 0x3a2e20, 0, { p: add(hs, 0.02, 0.0, 0.05) });
  c.box(0.052, 0.26, 0.19, C.paper, 0, { p: add(hs, 0.03, -0.01, 0.05) });
  c.box(0.054, 0.04, 0.08, C.steel, 0, { p: add(hs, 0.03, 0.14, 0.05) }, SURF.metal);
  return [{ bone: 'head', b: h }, { bone: 'handslotl', b: c }, lanyard(f, C.magenta, C.paper, C.magenta)];
}

function actor(f: Fig): GearPiece[] {
  return [lanyard(f, C.black, C.paper, C.amber)];
}

export const GEAR: Record<Role, (f: Fig) => GearPiece[]> = {
  player,
  standin,
  runner,
  enforcer,
  heretic,
  understudy,
  merchant,
  gaffer,
  supervisor,
  actor,
};
