/**
 * Station landmarks: the hub's vendors and a sector's gate and exit, each a clear silhouette
 * with its own light colour so it reads from the top-down camera.
 *
 * merchant: counter under a cyan sign | gaffer: cart of cracked stage lights | supervisor:
 * plexiglass booth with an ultraviolet strip | vending: the machine with a kiosk sign |
 * proptable: workbench with pegboard and task lamp | dubbing: booth with tape reels and an
 * on-air light | gate: big shutter with hazard stripes and an amber beacon | exit: freight lift
 * platform with a pulsing ring (amber closed, green-cyan open).
 */
import * as THREE from 'three/webgpu';
import type { StationKind } from '../../../../sim/level/schema';
import { DETAIL, FX, type PartKit } from '../kit/partKit';
import { C, PROP_BUILDERS } from '../props/propBuilders';

const metal = { roughness: 0.5, metalness: 0.7 };
const ply = { roughness: 0.85, detail: DETAIL.PLYWOOD };
const plasticLook = { roughness: 0.6, detail: DETAIL.PLASTIC };

/** Sign board with glowing strokes (abstract glyphs; text is HUD business). */
function sign(k: PartKit, w: number, h: number, x: number, y: number, z: number, hex: number): void {
  k.bevel(w, h, 0.1, 0.02, x, y, z, C.darkSteel, metal);
  k.box(w - 0.1, h - 0.1, 0.02, x, y + 0.05, z + 0.05, 0x0a0c0f, { roughness: 0.4, metalness: 0.5 });
  const strokes = Math.max(3, Math.round(w * 3));
  for (let i = 0; i < strokes; i++) {
    const sx = x - w / 2 + (w / strokes) * (i + 0.5);
    const tall = i % 3 === 1;
    k.box(0.05, tall ? h * 0.6 : h * 0.35, 0.03, sx, y + h * 0.2, z + 0.06, hex, { emissive: 3.2 });
    if (i % 2 === 0) k.box(w / strokes - 0.08, 0.04, 0.03, sx, y + h * 0.2, z + 0.06, hex, { emissive: 3.2 });
  }
  k.box(w - 0.1, 0.03, 0.03, x, y + 0.08, z + 0.06, hex, { emissive: 2 });
  // Mounting lugs and a dangling power lead.
  for (const sx of [-1, 1]) {
    k.cyl(0.015, 0.015, 0.03, x + sx * (w / 2 - 0.05), y + h - 0.06, z + 0.06, C.steel, metal, 6);
    k.cyl(0.015, 0.015, 0.03, x + sx * (w / 2 - 0.05), y + 0.04, z + 0.06, C.steel, metal, 6);
  }
  k.cable([x + w / 2 - 0.2, y, z], [x + w / 2 - 0.05, y - 0.5, z - 0.1], 0.1, 0.012);
}

/** A row of rivets or bolt heads along x. */
function bolts(k: PartKit, n: number, x0: number, x1: number, y: number, z: number): void {
  for (let i = 0; i < n; i++)
    k.cyl(0.018, 0.018, 0.015, x0 + ((x1 - x0) * i) / (n - 1), y, z, C.steel, metal, 6);
}

/** Louvre vent: n slats between y0 and y1 on a front face at z. */
function vent(k: PartKit, w: number, x: number, y0: number, y1: number, z: number, n = 5): void {
  k.box(w, y1 - y0 + 0.04, 0.02, x, y0 - 0.02, z, 0x050607, { roughness: 0.9 });
  for (let i = 0; i < n; i++)
    k.box(w - 0.04, 0.012, 0.03, x, y0 + ((y1 - y0) * i) / (n - 1), z + 0.01, C.steel, {
      ...metal,
      rot: [0.4, 0, 0],
    });
}

/** Small status LED cluster (green, amber, red) along x. */
function leds(k: PartKit, x: number, y: number, z: number): void {
  const cols = [0x3cff9a, C.amber, C.red];
  cols.forEach((c, i) => {
    k.box(0.03, 0.03, 0.015, x + i * 0.05, y, z, c, {
      emissive: i === 2 ? 2.8 : 2.2,
      fx: i === 1 ? FX.BLINK : FX.NONE,
    });
  });
}

/** Paper tag / label plate: pale plate with two dark text bars. */
function tag(k: PartKit, w: number, h: number, x: number, y: number, z: number, hex = C.hazardWhite): void {
  k.box(w, h, 0.012, x, y, z, hex, { roughness: 0.8 });
  k.box(w * 0.7, h * 0.16, 0.004, x, y + h * 0.62, z + 0.008, 0x15171a);
  k.box(w * 0.5, h * 0.12, 0.004, x - w * 0.1, y + h * 0.3, z + 0.008, 0x15171a);
}

function merchant(k: PartKit): void {
  // Counter: bevelled casing, kick plinth, panel seams, rubber top mat, card reader, ledger tag.
  k.box(2.3, 0.12, 0.7, 0, 0, 0.3, 0x0e0f11, { roughness: 0.9 });
  k.bevel(2.4, 0.95, 0.8, 0.03, 0, 0.1, 0.3, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  for (const x of [-0.6, 0, 0.6]) k.box(0.014, 0.8, 0.012, x, 0.18, 0.705, 0x07080a);
  bolts(k, 6, -1.0, 1.0, 0.2, 0.71);
  bolts(k, 6, -1.0, 1.0, 0.98, 0.71);
  k.bevel(2.5, 0.07, 0.95, 0.025, 0, 1.05, 0.3, C.cream, { roughness: 0.4 });
  k.box(1.6, 0.012, 0.5, -0.2, 1.12, 0.35, 0x1b1d20, { roughness: 0.95 });
  k.bevel(0.36, 0.05, 0.28, 0.015, 0.85, 1.12, 0.45, C.amber, { roughness: 0.35, emissive: 0.12 });
  k.bevel(0.2, 0.1, 0.14, 0.02, -0.95, 1.12, 0.5, C.plastic, { roughness: 0.5 });
  k.add(new THREE.PlaneGeometry(0.14, 0.05), -0.95, 1.2, 0.575, C.screen, {
    emissive: 2.2,
    fx: FX.SCREEN,
    rot: [-0.5, 0, 0],
  });
  tag(k, 0.34, 0.2, -0.45, 1.12, 0.55, C.hazardWhite);
  leds(k, 0.55, 0.94, 0.705);
  vent(k, 0.5, -0.85, 0.3, 0.7, 0.705, 6);
  // Back shelving: plywood wall, steel shelves, labelled stock boxes, caged work light, cables.
  k.box(2.4, 2.0, 0.4, 0, 0, -0.7, C.plywoodDark, ply);
  for (let r = 0; r < 3; r++) {
    k.box(2.3, 0.04, 0.4, 0, 0.6 + r * 0.5, -0.55, C.steel, metal);
    k.box(2.3, 0.04, 0.02, 0, 0.58 + r * 0.5, -0.34, C.darkSteel, metal);
    for (let i = 0; i < 6; i++) {
      const col = [C.amber, C.crimson, C.olive, C.hazardWhite][(i + r) % 4] ?? C.amber;
      k.bevel(0.18, 0.22, 0.2, 0.012, -1 + i * 0.4, 0.64 + r * 0.5, -0.5, col, { roughness: 0.6 });
      k.box(0.1, 0.05, 0.004, -1 + i * 0.4, 0.72 + r * 0.5, -0.397, 0xe8e4d8, { roughness: 0.8 });
    }
  }
  for (const x of [-1.15, 1.15]) {
    k.bevel(0.08, 2.4, 0.08, 0.015, x, 0, -0.5, C.darkSteel, metal);
    k.cyl(0.05, 0.05, 0.02, x, 0, -0.5, C.steel, metal, 6);
  }
  k.bevel(0.3, 0.18, 0.2, 0.04, 0.9, 1.75, -0.35, C.darkSteel, metal);
  k.cyl(0.06, 0.06, 0.02, 0.9, 1.73, -0.25, 0xfff0c0, { emissive: 2.4 }, 8);
  k.cable([0.9, 1.9, -0.45], [1.15, 1.3, -0.5], 0.18, 0.014);
  k.cable([-1.15, 2.3, -0.5], [-0.6, 2.0, -0.35], 0.12, 0.012);
  sign(k, 2.2, 0.55, 0, 2.3, -0.5, C.cyan);
}

function gaffer(k: PartKit): void {
  PROP_BUILDERS.cart(k);
  // Cracked stage lights: lamp bodies with dim lenses, one still alive.
  for (let i = 0; i < 3; i++) {
    const x = -0.4 + i * 0.4;
    k.cyl(0.13, 0.15, 0.32, x, 0.66, 0, C.rubber, { roughness: 0.6, rot: [Math.PI / 2 - 0.4, 0, 0] }, 10);
    k.add(new THREE.CircleGeometry(0.12, 10), x, 0.93, 0.13, i === 1 ? C.amber : 0x40342a, {
      emissive: i === 1 ? 2.5 : 0.15,
      fx: i === 1 ? FX.BLINK : FX.NONE,
      rot: [-0.4, 0, 0],
    });
  }
  k.rod([-0.9, 0, 0.8], [-0.9, 1.8, 0.8], 0.025, C.darkSteel, metal, 6);
  k.box(0.6, 0.3, 0.4, -0.9, 0, 0.8, C.amber, { roughness: 0.5, emissive: 0.05 });
  sign(k, 1.2, 0.4, 0.2, 1.6, -0.6, C.amber);
}

function supervisor(k: PartKit): void {
  PROP_BUILDERS.booth(k);
  // Desk console inside: bevelled slab, lit status screen, ticket slot, intercom grille, cables.
  k.bevel(0.7, 0.5, 0.12, 0.025, 0, 0.98, -0.5, C.plastic, { roughness: 0.4 });
  k.panel(0.5, 0.32, 0, 1.25, -0.435, C.uv, { emissive: 1.8, fx: FX.SCREEN });
  k.box(0.56, 0.02, 0.05, 0, 1.0, -0.42, C.darkSteel, metal);
  k.box(0.2, 0.012, 0.02, 0.2, 1.16, -0.43, 0x000000);
  for (let i = 0; i < 5; i++) k.box(0.14, 0.012, 0.01, -0.22, 1.04 + i * 0.024, -0.43, C.steel, metal);
  leds(k, 0.18, 1.0, -0.435);
  tag(k, 0.26, 0.16, -0.12, 0.7, 0.8, C.hazardWhite);
  k.cable([0.3, 0.98, -0.55], [0.7, 0.2, -0.3], 0.2, 0.016);
  k.cable([-0.3, 0.98, -0.55], [-0.7, 0.15, -0.5], 0.15, 0.014);
  // Frame details: corner brackets and a hazard kick strip.
  for (const x of [-0.8, 0.8])
    for (const y of [0.3, 1.1, 1.9]) k.box(0.1, 0.1, 0.1, x, y, 0.8, C.darkSteel, metal);
  for (let i = 0; i < 10; i++)
    k.box(0.12, 0.08, 0.012, -0.72 + i * 0.16, 0.11, 0.86, i % 2 ? C.hazardYellow : C.rubber, {
      roughness: 0.6,
      rot: [0, 0, 0.5],
    });
  sign(k, 1.4, 0.35, 0, 2.35, 0.82, C.uv);
}

function vending(k: PartKit): void {
  PROP_BUILDERS.vending(k);
  vent(k, 0.5, -0.1, 0.06, 0.2, 0.425, 4);
  tag(k, 0.2, 0.14, 0.32, 0.45, 0.415, C.hazardWhite);
  k.cable([0.45, 1.95, 0.0], [0.6, 1.4, -0.2], 0.15, 0.014);
  sign(k, 0.95, 0.35, 0, 2.3, 0.3, C.magenta);
}

function proptable(k: PartKit): void {
  // Workbench: bevelled top over a steel frame, lower shelf, drawers with pulls, vice, bolts.
  k.bevel(2.0, 0.08, 0.9, 0.02, 0, 0.88, 0, C.plywood, ply);
  k.box(2.0, 0.015, 0.9, 0, 0.8, 0, C.darkSteel, metal);
  for (const x of [-0.9, 0.9])
    for (const z of [-0.38, 0.38]) k.bevel(0.08, 0.88, 0.08, 0.012, x, 0, z, C.darkSteel, metal);
  k.box(1.8, 0.04, 0.75, 0, 0.25, 0, C.steel, metal);
  for (let i = 0; i < 3; i++) {
    k.bevel(0.5, 0.18, 0.04, 0.01, -0.55 + i * 0.55, 0.58, 0.4, C.darkSteel, metal);
    k.box(0.2, 0.025, 0.03, -0.55 + i * 0.55, 0.67, 0.43, C.steel, metal);
  }
  k.bevel(0.2, 0.12, 0.18, 0.02, -0.8, 0.96, 0.2, C.darkSteel, metal);
  k.box(0.05, 0.05, 0.14, -0.8, 1.08, 0.2, C.steel, metal);
  // Pegboard with tool silhouettes and hung cables.
  k.box(2.0, 1.2, 0.04, 0, 0.96, -0.45, C.plywoodDark, ply);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 9; c++)
      k.box(0.015, 0.015, 0.005, -0.85 + c * 0.21, 1.15 + r * 0.25, -0.425, 0x0a0a0a);
  for (let i = 0; i < 9; i++)
    k.box(0.04, 0.3, 0.03, -0.8 + i * 0.2, 1.4 + (i % 2) * 0.2, -0.42, C.steel, metal);
  k.cable([0.5, 1.9, -0.42], [0.8, 1.7, -0.4], 0.2, 0.012);
  // Props on the table: red case with clasps, soldering iron, task lamp with a lit shade.
  k.bevel(0.3, 0.18, 0.22, 0.025, 0.7, 0.96, 0.15, C.crimson, { roughness: 0.5 });
  for (const x of [-0.08, 0.08]) k.box(0.04, 0.04, 0.015, 0.7 + x, 1.07, 0.27, C.steel, metal);
  k.rod([-0.7, 0.96, 0.1], [-0.6, 1.5, 0.0], 0.02, C.steel, metal, 6);
  k.cyl(0.12, 0.05, 0.14, -0.55, 1.42, 0.05, C.plastic, { roughness: 0.5 }, 10);
  k.add(new THREE.CircleGeometry(0.1, 10), -0.55, 1.41, 0.05, 0xfff0c0, {
    emissive: 3,
    rot: [Math.PI / 2, 0, 0],
  });
  k.bevel(0.2, 0.06, 0.1, 0.01, 0.2, 0.96, 0.3, C.hazardYellow, { roughness: 0.5 });
  k.add(new THREE.PlaneGeometry(0.1, 0.03), 0.2, 1.03, 0.351, C.screen, { emissive: 2, fx: FX.SCREEN });
  tag(k, 0.2, 0.13, 0.45, 0.96, 0.4, C.hazardWhite);
  sign(k, 1.0, 0.3, 0, 2.3, -0.45, C.ochre);
}

function dubbing(k: PartKit): void {
  // Sound-proofed cabinet: bevelled shell, foam wedges on the lintel, lit viewing window.
  k.bevel(1.8, 2.3, 1.4, 0.05, 0, 0, -0.2, 0x26292e, { roughness: 0.9 });
  for (const x of [-0.6, 0.6]) k.box(0.02, 2.1, 0.02, x, 0.1, 0.51, 0x0a0b0d);
  bolts(k, 7, -0.8, 0.8, 0.08, 0.51);
  k.bevel(1.3, 1.3, 0.06, 0.03, 0, 0.85, 0.5, C.darkSteel, metal);
  k.box(1.2, 1.2, 0.04, 0, 0.9, 0.54, C.glass, { roughness: 0.05, emissive: 0.04 });
  k.box(1.1, 0.5, 0.02, 0, 0.95, 0.52, 0x4a1d36, { emissive: 0.5 });
  // Tape reels with spokes and tape path, a meter and a row of faders.
  for (const x of [-0.45, 0.45]) {
    k.add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), x, 0.5, 0.52, C.steel, {
      ...metal,
      rot: [Math.PI / 2, 0, 0],
    });
    k.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8), x, 0.5, 0.53, C.rubber, {
      rot: [Math.PI / 2, 0, 0],
    });
    for (let a = 0; a < 3; a++)
      k.box(0.34, 0.03, 0.01, x, 0.5, 0.55, C.darkSteel, { ...metal, rot: [0, 0, (a * Math.PI) / 3] });
  }
  k.rod([-0.45, 0.72, 0.55], [0.45, 0.72, 0.55], 0.006, C.rubber, {}, 4);
  k.bevel(0.5, 0.2, 0.05, 0.015, 0, 0.14, 0.52, C.plastic, plasticLook);
  k.add(new THREE.PlaneGeometry(0.4, 0.1), 0, 0.24, 0.552, 0x3cff9a, { emissive: 1.8, fx: FX.SCREEN });
  for (let i = 0; i < 6; i++)
    k.box(0.025, 0.04, 0.02, -0.75 + i * 0.07, 0.2, 0.53, i % 2 ? C.amber : C.steel, { roughness: 0.4 });
  leds(k, 0.55, 0.22, 0.545);
  k.box(0.5, 0.18, 0.06, 0, 2.35, 0.4, C.red, { emissive: 3.5, fx: FX.BLINK });
  k.bevel(0.56, 0.24, 0.1, 0.03, 0, 2.32, 0.38, C.darkSteel, metal);
  k.bevel(1.9, 0.08, 1.5, 0.03, 0, 2.3, -0.2, C.darkSteel, metal);
  for (let i = 0; i < 6; i++)
    k.box(0.28, 0.12, 0.22, -0.7 + i * 0.28, 2.38, -0.2, 0x1a1c20, { roughness: 1 });
  k.cable([0.85, 2.3, -0.5], [1.0, 0.5, -0.6], 0.25, 0.02);
  k.cable([-0.8, 2.3, -0.6], [-1.0, 0.2, -0.3], 0.2, 0.018);
}

function gate(k: PartKit): void {
  const w = 4.2;
  for (const x of [-w / 2, w / 2])
    k.box(0.35, 3.3, 0.5, x, 0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  k.box(w + 0.35, 0.5, 0.55, 0, 3.0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  // Corrugated shutter.
  for (let i = 0; i < 14; i++)
    k.box(w - 0.3, 0.16, 0.06, 0, 0.1 + i * 0.21, (i % 2) * 0.03, 0x5a5e62, {
      ...metal,
      detail: DETAIL.RUST,
    });
  // Hazard stripes along the bottom rail.
  for (let i = 0; i < 12; i++)
    k.box(0.32, 0.12, 0.02, -w / 2 + 0.35 + i * 0.32, 0.25, 0.08, i % 2 ? C.hazardYellow : C.rubber, {
      roughness: 0.6,
      rot: [0, 0, 0.5],
    });
  k.cyl(0.14, 0.16, 0.28, 0, 3.5, 0.1, C.amber, { emissive: 4, fx: FX.BEACON, roughness: 0.2 }, 12);
  k.cyl(0.18, 0.18, 0.05, 0, 3.48, 0.1, C.darkSteel, metal, 12);
}

function exit(k: PartKit): void {
  k.box(3.0, 0.12, 3.0, 0, 0, 0, C.darkSteel, { ...metal, detail: DETAIL.RUST });
  for (let i = 0; i < 9; i++) k.box(2.8, 0.02, 0.06, 0, 0.12, -1.2 + i * 0.3, 0x1a1c1f, metal);
  for (const x of [-1.45, 1.45])
    for (const z of [-1.45, 1.45]) k.box(0.14, 3.2, 0.14, x, 0, z, C.hazardYellow, { roughness: 0.5 });
  k.box(3.1, 0.12, 0.14, 0, 3.2, -1.45, C.darkSteel, metal);
  k.box(3.1, 0.12, 0.14, 0, 3.2, 1.45, C.darkSteel, metal);
  k.ring(1.15, 0.05, 0, 0.16, 0, C.amber, { emissive: 4.5, fx: FX.EXIT_RING }, 32);
  k.ring(0.7, 0.025, 0, 0.16, 0, C.amber, { emissive: 3, fx: FX.EXIT_RING }, 24);
  // Chevrons pointing in.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.box(0.35, 0.02, 0.08, Math.sin(a) * 1.35, 0.13, Math.cos(a) * 1.35, C.hazardYellow, {
      emissive: 0.4,
      rot: [0, a, 0],
    });
  }
}

export const STATION_BUILDERS: Record<StationKind, (k: PartKit) => void> = {
  merchant,
  gaffer,
  supervisor,
  vending,
  proptable,
  dubbing,
  gate,
  exit,
};
