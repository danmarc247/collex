/**
 * Hardware of the Sector III abilities, modelled from kit primitives: wall columns, beam emitters,
 * mirror plates and the devices that show an elite's affix. Front is +z.
 */
import type * as THREE from 'three/webgpu';
import { HEX_R } from '../../../../../sim/hex';
import { PartKit } from '../../../level/kit/partKit';
import { AMBER, BLACK, bolt, brushed, COPPER, cast, copper, dark, GUNMETAL, lamp, STEEL } from './metal';

/** Height of a wall column when it is fully up. */
export const COLUMN_HEIGHT = 1.45;
/** Height at which an emitter's beam leaves. */
export const EMITTER_HEIGHT = 0.95;
/** Distance from an emitter's centre to its lens. */
export const EMITTER_REACH = 0.42;

export type Sector3Part =
  'column' | 'emitter' | 'mirror' | 'prism' | 'shard' | 'canister' | 'slab' | 'chevron';

/** Six-sided column that fills one floor cell exactly: what it covers is what is blocked. */
function column(): THREE.BufferGeometry {
  const k = new PartKit();
  const r = HEX_R - 0.03;
  k.cyl(r, r, COLUMN_HEIGHT - 0.42, 0, 0, 0, GUNMETAL, cast, 6);
  k.cyl(r - 0.05, r - 0.05, 0.07, 0, COLUMN_HEIGHT - 0.42, 0, 0xffffff, lamp, 6);
  k.cyl(r, r, 0.24, 0, COLUMN_HEIGHT - 0.35, 0, STEEL, brushed, 6);
  k.cyl(r - 0.1, r, 0.11, 0, COLUMN_HEIGHT - 0.11, 0, STEEL, brushed, 6);
  k.cyl(r - 0.24, r - 0.24, 0.02, 0, COLUMN_HEIGHT, 0, BLACK, dark, 6);
  // Hazard paint on the six faces of the head.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const d = r * Math.cos(Math.PI / 6) + 0.006;
    k.box(0.3, 0.09, 0.012, Math.cos(a) * d, COLUMN_HEIGHT - 0.29, Math.sin(a) * d, AMBER, {
      roughness: 0.7,
      rot: [0, Math.PI / 2 - a, 0],
    });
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

export function buildSector3Hardware(): Record<Sector3Part, THREE.BufferGeometry> {
  return {
    column: column(),
    emitter: emitter(),
    mirror: mirror(),
    prism: prism(),
    shard: shard(),
    canister: canister(),
    slab: slab(),
    chevron: chevron(),
  };
}
