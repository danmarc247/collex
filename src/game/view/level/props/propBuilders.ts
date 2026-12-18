/**
 * Prop builders: every PROP_KINDS entry modelled in code from kit primitives.
 *
 * Sized against the 1.7 m player, pivot at the ground centre, front toward +z. Each builder
 * returns one merged geometry (see PartKit) drawn with the shared kit material. Colours are
 * sRGB hex; emissive parts glow in their own colour. Swap a builder to restyle a prop: the
 * catalogue (propCatalogue.ts) only maps kind -> builder.
 */
import * as THREE from 'three/webgpu';
import type { PropKind } from '../../../../sim/level/schema';
import { DETAIL, FX, PartKit } from '../kit/partKit';

/** Prop colours (sRGB). */
export const C = {
  steel: 0x4a5058,
  darkSteel: 0x24282d,
  rust: 0x6b3a22,
  rubber: 0x0e0f11,
  olive: 0x3b4233,
  dumpster: 0x2c4a3e,
  blueBarrel: 0x2a4a6a,
  redBarrel: 0x8a1a22,
  hazardWhite: 0xd8d4c8,
  hazardYellow: 0xd9a21b,
  plywood: 0x9a7648,
  plywoodDark: 0x6a4f30,
  paintedConcrete: 0x5a5c5e,
  plastic: 0x1c1e22,
  cream: 0xb8b0a0,
  cyan: 0x18e0d0,
  magenta: 0xff2e88,
  crimson: 0xd1123f,
  amber: 0xffb347,
  uv: 0x7a3cff,
  ochre: 0xc8922a,
  screen: 0x4fe8d8,
  red: 0xff2020,
  concrete: 0x55575a,
  glass: 0x18242c,
  canvas: 0x5d5a48,
} as const;

const metal = { roughness: 0.55, metalness: 0.7 };
const rusty = { roughness: 0.8, metalness: 0.4, detail: DETAIL.RUST };
const ply = { roughness: 0.85, detail: DETAIL.PLYWOOD };
const plastic = { roughness: 0.6, detail: DETAIL.PLASTIC };

function crate(k: PartKit): void {
  k.box(0.9, 0.78, 0.9, 0, 0, 0, C.plywood, ply);
  // Frame boards on every vertical edge and around the top.
  for (const [x, z] of [
    [-0.43, -0.43],
    [0.43, -0.43],
    [-0.43, 0.43],
    [0.43, 0.43],
  ] as const)
    k.box(0.08, 0.8, 0.08, x, 0, z, C.plywoodDark, ply);
  k.box(0.94, 0.07, 0.94, 0, 0.74, 0, C.plywoodDark, ply);
  // Stencil band: the production's asset tag.
  k.box(0.6, 0.12, 0.01, 0, 0.38, 0.455, C.hazardWhite, { roughness: 0.7 });
}

function barrel(k: PartKit, body: number, band: number): void {
  k.cyl(0.3, 0.3, 0.9, 0, 0, 0, body, rusty, 14);
  k.ring(0.302, 0.018, 0, 0.3, 0, C.darkSteel, metal);
  k.ring(0.302, 0.018, 0, 0.6, 0, C.darkSteel, metal);
  k.cyl(0.302, 0.302, 0.12, 0, 0.42, 0, band, { roughness: 0.6 }, 14);
  k.cyl(0.27, 0.27, 0.02, 0, 0.9, 0, C.darkSteel, metal, 14);
  k.cyl(0.04, 0.04, 0.03, 0.15, 0.91, 0, C.steel, metal, 6);
}

function dumpster(k: PartKit): void {
  k.box(1.8, 1.05, 1.0, 0, 0.12, 0, C.dumpster, rusty);
  k.box(1.86, 0.08, 1.06, 0, 1.12, 0, C.darkSteel, metal);
  // Lid, propped open at the back.
  k.box(1.82, 0.04, 1.0, 0, 1.28, -0.2, C.rubber, { roughness: 0.7, rot: [-0.35, 0, 0] });
  for (const x of [-0.75, 0.75])
    for (const z of [-0.38, 0.38]) k.cyl(0.08, 0.08, 0.06, x, 0, z, C.rubber, {}, 8);
  k.box(1.6, 0.06, 0.04, 0, 0.75, 0.52, C.darkSteel, metal);
  k.box(0.5, 0.2, 0.01, -0.5, 0.5, 0.505, C.hazardYellow, { roughness: 0.6 });
}

function vending(k: PartKit): void {
  k.bevel(0.95, 1.95, 0.8, 0.04, 0, 0, 0, C.plastic, plastic);
  // Lit front panel in a steel bezel, product rows on coil shelves, keypad, coin slot, chute.
  k.bevel(0.66, 1.31, 0.03, 0.01, -0.12, 0.5, 0.4, C.darkSteel, metal);
  k.panel(0.6, 1.25, -0.12, 1.15, 0.418, C.cyan, { emissive: 1.6, roughness: 0.2 });
  for (let r = 0; r < 5; r++) {
    k.box(0.58, 0.012, 0.06, -0.12, 0.6 + r * 0.22, 0.42, C.darkSteel, metal);
    for (let c = 0; c < 4; c++) {
      const col = [C.magenta, C.amber, C.crimson, C.hazardWhite][(r + c) % 4] ?? C.amber;
      k.bevel(0.09, 0.14, 0.05, 0.012, -0.36 + c * 0.16, 0.62 + r * 0.22, 0.43, col, { emissive: 0.5 });
    }
  }
  k.bevel(0.22, 1.1, 0.03, 0.01, 0.32, 0.7, 0.405, C.darkSteel, metal);
  for (let i = 0; i < 6; i++)
    k.box(0.05, 0.035, 0.012, 0.28 + (i % 2) * 0.08, 1.0 + Math.floor(i / 2) * 0.06, 0.425, C.steel, metal);
  k.box(0.14, 0.05, 0.012, 0.32, 1.22, 0.425, 0x3cff9a, { emissive: 2, fx: FX.SCREEN });
  k.box(0.1, 0.08, 0.02, 0.32, 1.35, 0.42, C.magenta, { emissive: 2.5 });
  k.box(0.02, 0.1, 0.012, 0.32, 0.85, 0.425, 0x000000);
  k.bevel(0.6, 0.2, 0.06, 0.02, -0.12, 0.22, 0.41, C.rubber, { roughness: 0.7 });
  k.box(0.5, 0.02, 0.03, -0.12, 0.3, 0.45, C.darkSteel, metal);
  // Side vent, caution tag and a dead bulb strip on top.
  for (let i = 0; i < 5; i++) k.box(0.012, 0.5, 0.01, -0.478, 0.9 + i * 0.0, -0.2 + i * 0.08, C.rubber);
  k.box(0.12, 0.08, 0.004, 0.32, 0.6, 0.422, C.hazardYellow, { roughness: 0.6 });
  // Top sign.
  k.bevel(0.95, 0.22, 0.04, 0.012, 0, 1.95, 0.38, C.magenta, { emissive: 2.2 });
}

function telescreen(k: PartKit): void {
  k.cyl(0.05, 0.07, 1.4, 0, 0, 0, C.darkSteel, metal, 8);
  k.box(0.5, 0.06, 0.4, 0, 0, 0, C.darkSteel, metal);
  k.box(1.3, 0.85, 0.32, 0, 1.25, 0, C.plastic, plastic);
  k.panel(1.12, 0.68, 0, 1.675, 0.162, C.screen, { emissive: 1.8, roughness: 0.15, fx: FX.SCREEN });
  k.box(0.08, 0.04, 0.02, 0.55, 1.29, 0.165, C.red, { emissive: 3, fx: FX.BLINK });
}

function pipe(k: PartKit): void {
  k.rod([-1, 0.45, 0], [1, 0.45, 0], 0.16, C.rust, rusty, 12);
  k.rod([-1.02, 0.45, 0], [-0.94, 0.45, 0], 0.22, C.darkSteel, metal, 12);
  k.rod([0.94, 0.45, 0], [1.02, 0.45, 0], 0.22, C.darkSteel, metal, 12);
  k.rod([-0.1, 0.45, 0], [0.1, 0.45, 0], 0.2, C.darkSteel, metal, 12);
  for (const x of [-0.6, 0.6]) {
    k.box(0.08, 0.3, 0.5, x, 0, 0, C.darkSteel, metal);
  }
  // Valve wheel.
  k.ring(0.14, 0.02, 0, 0.75, 0, C.crimson, { roughness: 0.5 });
  k.rod([0, 0.6, 0], [0, 0.75, 0], 0.03, C.steel, metal, 6);
}

function cableSpool(k: PartKit): void {
  const disc = (z: number) =>
    k.add(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 16), 0, 0.55, z, C.plywood, {
      ...ply,
      rot: [Math.PI / 2, 0, 0],
    });
  disc(-0.3);
  disc(0.3);
  k.add(new THREE.CylinderGeometry(0.38, 0.38, 0.56, 16), 0, 0.55, 0, C.rubber, {
    roughness: 0.5,
    rot: [Math.PI / 2, 0, 0],
  });
  k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.66, 8), 0, 0.55, 0, C.plywoodDark, {
    ...ply,
    rot: [Math.PI / 2, 0, 0],
  });
  // Loose cable end on the floor.
  k.rod([0.35, 0.2, 0.1], [0.9, 0.03, 0.4], 0.03, C.rubber, { roughness: 0.5 }, 6);
}

function plywoodFlat(k: PartKit): void {
  // Painted-concrete front (faces +z), raw plywood back with braces: the staging shows.
  k.box(2.4, 2.4, 0.04, 0, 0, 0, C.plywood, ply);
  k.panel(2.4, 2.4, 0, 1.2, 0.021, C.paintedConcrete, { roughness: 0.9 });
  // Painted "cracks" and a fake stain on the front.
  k.panel(0.02, 0.9, -0.4, 1.4, 0.023, C.darkSteel, { roughness: 0.9, rot: [0, 0, 0.3] });
  k.panel(0.9, 0.5, 0.5, 0.45, 0.023, 0x3a3c3e, { roughness: 0.9 });
  // Back: stiles, a diagonal brace and a jack foot with a sandbag.
  for (const x of [-1.15, 0, 1.15]) k.box(0.06, 2.4, 0.06, x, 0, -0.05, C.plywoodDark, ply);
  k.box(2.4, 0.06, 0.06, 0, 1.2, -0.05, C.plywoodDark, ply);
  k.rod([-0.6, 0.02, -0.9], [-0.6, 1.8, -0.08], 0.035, C.plywoodDark, ply, 6);
  k.rod([0.6, 0.02, -0.9], [0.6, 1.8, -0.08], 0.035, C.plywoodDark, ply, 6);
  k.box(0.4, 0.15, 0.3, -0.6, 0, -0.8, C.canvas, { roughness: 0.95 });
  k.box(0.4, 0.15, 0.3, 0.6, 0, -0.8, C.canvas, { roughness: 0.95 });
}

function scaffold(k: PartKit): void {
  const w = 1.0;
  const d = 0.5;
  const h = 2.2;
  for (const x of [-w, w]) for (const z of [-d, d]) k.rod([x, 0, z], [x, h, z], 0.025, C.steel, metal, 6);
  for (const y of [0.9, 1.9]) {
    k.rod([-w, y, -d], [w, y, -d], 0.022, C.steel, metal, 6);
    k.rod([-w, y, d], [w, y, d], 0.022, C.steel, metal, 6);
    k.box(2.0, 0.04, 1.0, 0, y, 0, C.plywood, ply);
  }
  k.rod([-w, 0.1, d], [w, 1.8, d], 0.02, C.steel, metal, 6);
  k.box(0.6, 0.02, 0.01, 0, 1.6, d + 0.02, C.hazardYellow, { roughness: 0.6 });
}

function locker(k: PartKit): void {
  for (let i = 0; i < 3; i++) {
    const x = -0.5 + i * 0.5;
    k.box(0.48, 1.85, 0.5, x, 0, 0, i === 1 ? 0x3c4a54 : 0x34404a, {
      roughness: 0.5,
      metalness: 0.6,
      detail: DETAIL.RUST,
    });
    for (let v = 0; v < 4; v++) k.box(0.3, 0.015, 0.01, x, 1.55 + v * 0.05, 0.255, C.darkSteel, metal);
    k.box(0.03, 0.12, 0.02, x + 0.17, 0.95, 0.26, C.steel, metal);
  }
  // One door hangs open a crack.
  k.box(0.46, 1.8, 0.02, 0.62, 0.02, 0.35, 0x3c4a54, { roughness: 0.5, metalness: 0.6, rot: [0, -0.5, 0] });
}

function table(k: PartKit): void {
  k.box(1.4, 0.05, 0.8, 0, 0.72, 0, C.cream, { roughness: 0.6 });
  for (const x of [-0.64, 0.64])
    for (const z of [-0.34, 0.34]) k.box(0.05, 0.72, 0.05, x, 0, z, C.darkSteel, metal);
  // A stack of clipboards and a mug.
  k.box(0.32, 0.04, 0.24, -0.3, 0.77, 0.05, C.hazardWhite, { roughness: 0.9 });
  k.cyl(0.045, 0.04, 0.1, 0.35, 0.77, -0.1, C.crimson, { roughness: 0.5 }, 8);
}

function chair(k: PartKit): void {
  k.box(0.45, 0.05, 0.45, 0, 0.44, 0, C.olive, { roughness: 0.6 });
  k.box(0.45, 0.45, 0.04, 0, 0.49, -0.21, C.olive, { roughness: 0.6 });
  for (const x of [-0.2, 0.2])
    for (const z of [-0.2, 0.2]) k.box(0.03, 0.44, 0.03, x, 0, z, C.darkSteel, metal);
}

function officeChair(k: PartKit): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.rod([0, 0.08, 0], [Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3], 0.02, C.rubber, {}, 5);
    k.cyl(0.03, 0.03, 0.05, Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, C.rubber, {}, 6);
  }
  k.cyl(0.03, 0.03, 0.38, 0, 0.08, 0, C.steel, metal, 6);
  k.cyl(0.24, 0.24, 0.08, 0, 0.44, 0, C.rubber, { roughness: 0.7 }, 12);
  k.box(0.42, 0.5, 0.06, 0, 0.55, -0.22, C.rubber, { roughness: 0.7, rot: [-0.15, 0, 0] });
}

function floodlightStand(k: PartKit): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    k.rod([0, 1.2, 0], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], 0.02, C.darkSteel, metal, 5);
  }
  k.rod([0, 1.0, 0], [0, 2.1, 0], 0.025, C.darkSteel, metal, 6);
  k.box(0.5, 0.36, 0.22, 0, 2.0, 0, C.plastic, { ...plastic, rot: [-0.5, 0, 0] });
  k.add(new THREE.PlaneGeometry(0.42, 0.28), 0, 2.21, 0.1, 0xfff0d0, { emissive: 3.5, rot: [-0.5, 0, 0] });
  for (const x of [-0.22, 0.22])
    k.box(0.02, 0.36, 0.3, x, 2.0, 0.05, C.darkSteel, { ...metal, rot: [-0.5, 0, 0] });
}

function cameraPost(k: PartKit): void {
  k.box(0.3, 0.05, 0.3, 0, 0, 0, C.darkSteel, metal);
  k.cyl(0.05, 0.06, 2.5, 0, 0, 0, C.steel, metal, 8);
  k.box(0.04, 0.04, 0.3, 0, 2.4, 0.1, C.darkSteel, metal);
  k.box(0.18, 0.16, 0.42, 0, 2.3, 0.3, C.cream, { roughness: 0.4, rot: [0.35, 0, 0] });
  k.cyl(
    0.05,
    0.05,
    0.04,
    0,
    2.27,
    0.52,
    C.glass,
    { roughness: 0.05, metalness: 0.2, rot: [Math.PI / 2 + 0.35, 0, 0] },
    10,
  );
  k.box(0.04, 0.04, 0.04, 0.07, 2.44, 0.4, C.red, { emissive: 6, fx: FX.BLINK });
}

function rubble(k: PartKit): void {
  const chunks: [number, number, number, number, number][] = [
    [0, 0, 0, 0.5, 0.3],
    [0.35, 0, 0.2, 0.35, 0.8],
    [-0.3, 0, 0.25, 0.3, 1.9],
    [0.1, 0.2, -0.25, 0.32, 2.4],
    [-0.35, 0, -0.3, 0.25, 0.4],
    [0.45, 0, -0.35, 0.2, 1.2],
  ];
  for (const [x, y, z, s, r] of chunks)
    k.box(s, s * 0.6, s * 0.9, x, y, z, C.concrete, { roughness: 0.95, rot: [r * 0.3, r, r * 0.2] });
  k.rod([-0.2, 0.1, 0], [0.4, 0.7, 0.3], 0.012, C.rust, rusty, 4);
  k.rod([0.1, 0.05, -0.2], [-0.4, 0.5, 0.1], 0.012, C.rust, rusty, 4);
}

function acUnit(k: PartKit): void {
  k.box(1.0, 0.8, 0.6, 0, 0, 0, 0x8a8e88, { roughness: 0.6, metalness: 0.4, detail: DETAIL.RUST });
  k.cyl(0.3, 0.3, 0.02, -0.18, 0.4, 0.3, C.rubber, { roughness: 0.6, rot: [Math.PI / 2, 0, 0] }, 16);
  for (let i = -2; i <= 2; i++) k.box(0.62, 0.012, 0.01, -0.18, 0.4 + i * 0.1, 0.315, C.darkSteel, metal);
  for (let i = 0; i < 6; i++) k.box(0.012, 0.7, 0.02, 0.2 + i * 0.05, 0.05, 0.3, C.darkSteel, metal);
  k.rod([0.45, 0.1, -0.2], [0.45, 0.1, -0.6], 0.03, C.darkSteel, metal, 6);
}

function terminal(k: PartKit): void {
  k.box(0.6, 0.9, 0.5, 0, 0, 0, C.plastic, plastic);
  k.box(0.62, 0.5, 0.1, 0, 0.95, 0.05, C.plastic, { ...plastic, rot: [-0.45, 0, 0] });
  k.add(new THREE.PlaneGeometry(0.5, 0.34), 0, 1.2, 0.13, 0x3cff9a, {
    emissive: 1.7,
    fx: FX.SCREEN,
    rot: [-0.45, 0, 0],
  });
  k.box(0.5, 0.03, 0.2, 0, 0.9, 0.25, C.darkSteel, { ...metal, rot: [0.25, 0, 0] });
  k.box(0.04, 0.04, 0.01, 0.22, 0.75, 0.255, C.amber, { emissive: 3, fx: FX.BLINK });
}

function cart(k: PartKit): void {
  k.box(1.2, 0.06, 0.7, 0, 0.25, 0, C.darkSteel, metal);
  for (const x of [-0.5, 0.5])
    for (const z of [-0.28, 0.28])
      k.cyl(0.09, 0.09, 0.06, x, 0.05, z, C.rubber, { rot: [Math.PI / 2, 0, 0] }, 10);
  k.rod([0.6, 0.3, -0.3], [0.7, 1.0, -0.3], 0.02, C.steel, metal, 6);
  k.rod([0.6, 0.3, 0.3], [0.7, 1.0, 0.3], 0.02, C.steel, metal, 6);
  k.rod([0.7, 1.0, -0.3], [0.7, 1.0, 0.3], 0.02, C.steel, metal, 6);
  k.box(0.45, 0.35, 0.4, -0.25, 0.31, 0, C.plywood, ply);
  k.box(0.3, 0.25, 0.3, 0.2, 0.31, 0.05, C.olive, { roughness: 0.7 });
}

function booth(k: PartKit): void {
  const s = 0.8;
  const h = 2.2;
  for (const x of [-s, s]) for (const z of [-s, s]) k.box(0.06, h, 0.06, x, 0, z, C.steel, metal);
  k.box(1.7, 0.08, 1.7, 0, h, 0, C.darkSteel, metal);
  k.box(1.7, 0.1, 1.7, 0, 0, 0, C.darkSteel, metal);
  // Plexiglass: dark, glossy, faint reflection tint.
  const glass = { roughness: 0.04, metalness: 0.1, emissive: 0.05 };
  k.panel(1.56, 2.0, 0, 1.15, s, C.glass, glass);
  k.add(new THREE.PlaneGeometry(1.56, 2.0), s, 1.15, 0, C.glass, { ...glass, rot: [0, Math.PI / 2, 0] });
  k.add(new THREE.PlaneGeometry(1.56, 2.0), -s, 1.15, 0, C.glass, { ...glass, rot: [0, -Math.PI / 2, 0] });
  k.add(new THREE.PlaneGeometry(1.56, 2.0), 0, 1.15, -s, C.glass, { ...glass, rot: [0, Math.PI, 0] });
  k.box(1.0, 0.05, 0.5, 0, 0.95, -0.4, C.cream, { roughness: 0.6 });
  k.box(1.6, 0.06, 0.02, 0, 2.02, s + 0.02, C.uv, { emissive: 2.6 });
}

export const PROP_BUILDERS: Record<PropKind, (k: PartKit) => void> = {
  crate,
  barrel: (k) => barrel(k, C.blueBarrel, C.hazardYellow),
  barrel_red: (k) => barrel(k, C.redBarrel, C.hazardWhite),
  dumpster,
  vending,
  telescreen,
  pipe,
  cable_spool: cableSpool,
  plywood_flat: plywoodFlat,
  scaffold,
  locker,
  table,
  chair,
  office_chair: officeChair,
  floodlight_stand: floodlightStand,
  camera_post: cameraPost,
  rubble,
  ac_unit: acUnit,
  terminal,
  cart,
  booth,
};

/** Builds the merged geometry of one prop kind. */
export function buildPropGeometry(kind: PropKind): THREE.BufferGeometry {
  const k = new PartKit();
  PROP_BUILDERS[kind](k);
  return k.build();
}
