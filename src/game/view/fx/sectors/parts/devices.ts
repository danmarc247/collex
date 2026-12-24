/**
 * Hardware of the abilities in Sectors III to V, modelled from kit primitives: wall columns, beam
 * emitters, shield plates and the devices that show an elite's affix. Front is +z.
 */
import type * as THREE from 'three/webgpu';
import { HEX_R } from '../../../../../sim/core';
import { PartKit } from '../../../level/kit/partKit';
import { AMBER, BLACK, bolt, brushed, COPPER, cast, copper, dark, GUNMETAL, lamp, STEEL } from './metal';

/** Height of a wall column when it is fully up. */
export const COLUMN_HEIGHT = 1.45;
/** Height at which an emitter's beam leaves. */
export const EMITTER_HEIGHT = 0.95;
/** Distance from an emitter's centre to its lens. */
export const EMITTER_REACH = 0.42;
/** How deep an emitter stands in the floor, so that its beam lies on its lane as seen from the camera. */
export const EMITTER_SUNK = 0.75;

/** Six-sided column that fills one floor cell exactly: what it covers is what is blocked. */
function column(): THREE.BufferGeometry {
  const k = new PartKit();
  const r = HEX_R - 0.03;
  // A little light of its own: dark rooms must not swallow the sides of a wall.
  const body = { ...cast, emissive: 0.12 };
  k.cyl(r, r, COLUMN_HEIGHT - 0.35, 0, 0, 0, GUNMETAL, body, 6);
  k.cyl(r, r, 0.24, 0, COLUMN_HEIGHT - 0.35, 0, STEEL, { ...brushed, emissive: 0.06 }, 6);
  k.cyl(r - 0.1, r, 0.11, 0, COLUMN_HEIGHT - 0.11, 0, STEEL, brushed, 6);
  k.cyl(r - 0.24, r - 0.24, 0.02, 0, COLUMN_HEIGHT, 0, BLACK, dark, 6);
  // Every face: hazard paint on the head and a lit slot below it.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const d = r * Math.cos(Math.PI / 6) + 0.006;
    const at = (w: number, h: number, t: number, y: number, hex: number, o: object) =>
      k.box(w, h, t, Math.cos(a) * d, y, Math.sin(a) * d, hex, { ...o, rot: [0, Math.PI / 2 - a, 0] });
    at(0.34, 0.1, 0.012, COLUMN_HEIGHT - 0.29, AMBER, { roughness: 0.7, emissive: 0.45 });
    at(0.2, 0.62, 0.03, 0.34, BLACK, dark);
    at(0.1, 0.52, 0.045, 0.39, 0xffffff, lamp);
  }
  return k.build();
}

/** Beam emitter on three legs with a copper coil and a lens. */
function emitter(): THREE.BufferGeometry {
  const k = new PartKit();
  const h = EMITTER_HEIGHT;
  k.cyl(0.4, 0.46, 0.05, 0, 0, 0, GUNMETAL, cast, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + Math.PI;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    k.rod([sx * 0.36, 0.04, sz * 0.36], [sx * 0.07, h - 0.2, sz * 0.07], 0.04, STEEL, brushed, 6);
    bolt(k, sx * 0.38, 0.05, sz * 0.38);
  }
  k.cyl(0.1, 0.13, 0.16, 0, h - 0.3, 0, GUNMETAL, cast, 8);
  k.box(0.32, 0.3, 0.4, 0, h - 0.15, -0.12, STEEL, brushed);
  k.box(0.38, 0.06, 0.3, 0, h + 0.15, -0.12, GUNMETAL, cast);
  k.rod([0, h, 0.06], [0, h, 0.38], 0.13, GUNMETAL, cast, 10);
  for (const z of [0.12, 0.2, 0.28]) k.rod([0, h, z], [0, h, z + 0.03], 0.17, COPPER, copper, 10);
  const lens = new PartKit();
  lens.cyl(0.115, 0.115, 0.03, 0, 0, 0, 0xffffff, lamp, 10);
  k.add(lens.build(), 0, h, EMITTER_REACH - 0.04, 0xffffff, { ...lamp, rot: [Math.PI / 2, 0, 0] });
  return k.build();
}

/** Three angled mirror plates over the front quarter at a distance of 1 m; they cover 90 degrees. */
function mirror(): THREE.BufferGeometry {
  const k = new PartKit();
  const width = 0.5;
  for (const slot of [-1, 0, 1]) {
    const a = (slot * Math.PI) / 6;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    const at = (w: number, h: number, d: number, out: number, y: number, hex: number, o: object) =>
      k.box(w, h, d, x * (1 + out), y, z * (1 + out), hex, { ...o, rot: [0, a, 0] });
    at(width - 0.05, 0.72, 0.03, 0, 0.46, 0xdfe7ee, { roughness: 0.16, metalness: 0.7, emissive: 0.05 });
    at(width, 0.05, 0.07, 0, 0.41, GUNMETAL, cast);
    at(width, 0.05, 0.07, 0, 1.18, GUNMETAL, cast);
    at(width - 0.12, 0.022, 0.02, 0.03, 1.195, 0xffffff, lamp);
  }
  return k.build();
}

/** Crystal in a steel claw: the lens a caster scatters bolts with. */
function prism(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0, 0.16, 0.3, 0, 0, 0, 0xffffff, lamp, 4);
  k.cyl(0.16, 0, 0.2, 0, -0.2, 0, 0xffffff, lamp, 4);
  k.cyl(0.07, 0.05, 0.08, 0, -0.32, 0, GUNMETAL, cast, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    k.rod([sx * 0.05, -0.28, sz * 0.05], [sx * 0.21, -0.02, sz * 0.21], 0.018, STEEL, brushed, 5);
  }
  return k.build();
}

function shard(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0, 0.09, 0.34, 0, 0, 0, 0xffffff, lamp, 4);
  k.cyl(0.09, 0, 0.16, 0, -0.16, 0, 0xffffff, lamp, 4);
  k.cyl(0.1, 0.1, 0.03, 0, -0.015, 0, STEEL, brushed, 4);
  return k.build();
}

/** Pressure tank with a lit window: it goes off after its carrier's death. */
function canister(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.15, 0.15, 0.12, 0, 0, 0, STEEL, brushed, 10);
  k.cyl(0.125, 0.125, 0.2, 0, 0.12, 0, 0xffffff, lamp, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.rod(
      [Math.sin(a) * 0.14, 0.1, Math.cos(a) * 0.14],
      [Math.sin(a) * 0.14, 0.34, Math.cos(a) * 0.14],
      0.016,
      STEEL,
      brushed,
      5,
    );
  }
  k.cyl(0.1, 0.15, 0.1, 0, 0.32, 0, STEEL, brushed, 10);
  k.cyl(0.04, 0.04, 0.07, 0, 0.42, 0, COPPER, copper, 6);
  k.ring(0.152, 0.012, 0, 0.06, 0, AMBER, { roughness: 0.7 }, 10);
  return k.build();
}

/** Spare wall plate on the flank of an elite that can raise a wall. */
function slab(): THREE.BufferGeometry {
  const k = new PartKit();
  k.box(0.09, 0.78, 0.42, 0, 0, 0, GUNMETAL, cast);
  k.box(0.12, 0.08, 0.46, 0, 0.7, 0, STEEL, brushed);
  k.box(0.12, 0.08, 0.46, 0, 0, 0, STEEL, brushed);
  k.box(0.11, 0.05, 0.36, 0, 0.42, 0, 0xffffff, lamp);
  for (const z of [-0.13, 0, 0.13]) k.box(0.1, 0.1, 0.07, 0, 0.55, z, AMBER, { roughness: 0.7 });
  return k.build();
}

/** Flat arrow head on the floor, pointing along +z. */
function chevron(): THREE.BufferGeometry {
  const k = new PartKit();
  for (const side of [-1, 1])
    k.box(0.07, 0.025, 0.34, side * 0.1, 0, 0, 0xffffff, { ...lamp, rot: [0, -side * 0.7, 0] });
  return k.build();
}

/** A quarter of a round shield at a distance of 1 m; four of them close the circle. */
function plate(): THREE.BufferGeometry {
  const k = new PartKit();
  for (const slot of [-1, 1]) {
    const a = (slot * Math.PI) / 8;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    const at = (w: number, h: number, d: number, out: number, y: number, hex: number, o: object) =>
      k.box(w, h, d, x * (1 + out), y, z * (1 + out), hex, { ...o, rot: [0, a, 0] });
    at(0.7, 0.4, 0.05, 0, 0.5, STEEL, brushed);
    at(0.62, 0.1, 0.03, 0.03, 0.65, 0xffffff, lamp);
    at(0.74, 0.05, 0.08, 0, 0.46, GUNMETAL, cast);
    at(0.74, 0.05, 0.08, 0, 0.88, GUNMETAL, cast);
  }
  return k.build();
}

/** Four heavy plates over the front at a distance of 1 m; they cover 120 degrees. */
function front(): THREE.BufferGeometry {
  const k = new PartKit();
  for (const slot of [-1.5, -0.5, 0.5, 1.5]) {
    const a = (slot * Math.PI) / 6;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    const at = (w: number, h: number, d: number, out: number, y: number, hex: number, o: object) =>
      k.box(w, h, d, x * (1 + out), y, z * (1 + out), hex, { ...o, rot: [0, a, 0] });
    at(0.48, 0.92, 0.07, 0, 0.24, GUNMETAL, cast);
    at(0.5, 0.07, 0.1, 0, 1.14, STEEL, brushed);
    at(0.5, 0.07, 0.1, 0, 0.2, STEEL, brushed);
    at(0.07, 0.6, 0.03, 0.045, 0.42, 0xffffff, lamp);
  }
  return k.build();
}

/** Spike of ice with a cut tip. */
function ice(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.03, 0.13, 0.8, 0, 0, 0, 0xffffff, { ...lamp, roughness: 0.2 }, 5);
  return k.build();
}

/** Hatch of a floor charge: steel ring, six bolts, a lit core. */
function hatch(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.46, 0.5, 0.05, 0, 0, 0, GUNMETAL, cast, 12);
  k.ring(0.38, 0.035, 0, 0.06, 0, STEEL, brushed, 14);
  k.cyl(0.24, 0.28, 0.1, 0, 0.05, 0, 0xffffff, lamp, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    bolt(k, Math.sin(a) * 0.44, 0.05, Math.cos(a) * 0.44);
  }
  return k.build();
}

/** Spike that holds a slow field: three braces, a lit ring. */
function anchor(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.22, 0.28, 0.05, 0, 0, 0, GUNMETAL, cast, 6);
  k.cyl(0.02, 0.09, 0.7, 0, 0.04, 0, STEEL, brushed, 6);
  k.ring(0.17, 0.028, 0, 0.42, 0, 0xffffff, lamp, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    k.rod(
      [Math.sin(a) * 0.22, 0.04, Math.cos(a) * 0.22],
      [Math.sin(a) * 0.17, 0.42, Math.cos(a) * 0.17],
      0.018,
      STEEL,
      brushed,
      5,
    );
  }
  return k.build();
}

/** Dish on a mast: takes energy from whoever is near. */
function dish(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.02, 0.03, 0.3, 0, -0.3, 0, STEEL, brushed, 6);
  k.cyl(0.26, 0.07, 0.12, 0, 0, 0, GUNMETAL, cast, 10);
  k.ring(0.26, 0.018, 0, 0.12, 0, STEEL, brushed, 12);
  k.cyl(0.02, 0.05, 0.22, 0, 0.1, 0, 0xffffff, lamp, 6);
  return k.build();
}

/** Two prongs over a copper coil: gives back what is put into it. */
function coil(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.07, 0.07, 0.26, 0, -0.1, 0, GUNMETAL, cast, 8);
  for (let i = 0; i < 4; i++) k.ring(0.085, 0.018, 0, -0.06 + i * 0.06, 0, COPPER, copper, 10);
  for (const side of [-1, 1]) {
    k.rod([0, 0.16, 0], [side * 0.16, 0.26, 0], 0.022, STEEL, brushed, 5);
    k.rod([side * 0.16, 0.26, 0], [side * 0.1, 0.42, 0], 0.022, STEEL, brushed, 5);
  }
  k.cyl(0.04, 0.04, 0.07, 0, 0.3, 0, 0xffffff, lamp, 6);
  return k.build();
}

const DEVICES = {
  column,
  emitter,
  mirror,
  prism,
  shard,
  canister,
  slab,
  chevron,
  plate,
  front,
  ice,
  hatch,
  anchor,
  dish,
  coil,
} as const;

export type Device = keyof typeof DEVICES;

/** Builds the devices a Sector needs, and only those. */
export function buildDevices<D extends Device>(...names: readonly D[]): Record<D, THREE.BufferGeometry> {
  return Object.fromEntries(names.map((n) => [n, DEVICES[n]()])) as Record<D, THREE.BufferGeometry>;
}
