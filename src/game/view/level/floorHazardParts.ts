/**
 * Hardware of the floor hazards, modelled from kit primitives. Every builder returns one merged
 * geometry for an InstancedMesh; +x points along the jet or towards the other post.
 */
import type * as THREE from 'three/webgpu';
import { PartKit } from './kit/partKit';

/** Length of one grating or cable-channel segment, in metres. */
export const SEGMENT = 0.5;
/** Width the jet hardware is modelled for (twice the usual half width of a jet). */
export const JET_WIDTH = 1.3;
/** Height of the beam between two posts. */
export const WIRE_HEIGHT = 0.45;
/** Where a post's emitter ends, measured from the post's centre towards the other post. */
export const EMITTER_REACH = 0.2;

const STEEL = 0x8a929b;
const GUNMETAL = 0x4a515a;
const BLACK = 0x0b0d10;
const COPPER = 0xb4683a;
const CERAMIC = 0xc9c4b6;
const AMBER = 0xffb347;

const brushed = { roughness: 0.38, metalness: 0.8 };
const cast = { roughness: 0.62, metalness: 0.65 };
const copper = { roughness: 0.35, metalness: 0.85 };
const dark = { roughness: 0.9, metalness: 0.2 };

function bolt(k: PartKit, x: number, y: number, z: number): void {
  k.cyl(0.018, 0.018, 0.014, x, y, z, STEEL, brushed, 6);
}

/** Machined block with five nozzles, a copper feed pipe and a hand valve. Its mouth is at x = 0. */
export function buildJetBlock(): THREE.BufferGeometry {
  const k = new PartKit();
  k.box(0.56, 0.03, 1.46, -0.25, 0, 0, GUNMETAL, cast);
  for (const x of [-0.48, -0.02]) for (const z of [-0.69, 0.69]) bolt(k, x, 0.03, z);
  k.box(0.3, 0.2, JET_WIDTH, -0.2, 0.03, 0, STEEL, brushed);
  k.box(0.22, 0.05, 1.18, -0.2, 0.23, 0, GUNMETAL, cast);
  // Cooling ribs on the lid.
  for (let i = -5; i <= 5; i++) k.box(0.2, 0.025, 0.03, -0.2, 0.28, i * 0.1, STEEL, brushed);
  // Hazard paint on the front edge.
  for (let i = 0; i < 9; i++)
    k.box(0.012, 0.045, 0.142, -0.045, 0.182, (i - 4) * 0.144, i % 2 ? BLACK : AMBER, {
      roughness: 0.7,
    });
  for (let i = -2; i <= 2; i++) {
    const z = i * 0.24;
    k.rod([-0.06, 0.11, z], [0.03, 0.11, z], 0.055, GUNMETAL, cast, 10);
    k.rod([0.0, 0.11, z], [0.05, 0.11, z], 0.042, COPPER, copper, 10);
    k.box(0.004, 0.05, 0.05, 0.045, 0.085, z, BLACK, dark);
  }
  // Feed pipe along the back, with flanges and the valve.
  k.rod([-0.42, 0.14, -0.66], [-0.42, 0.14, 0.66], 0.05, COPPER, copper, 10);
  for (const z of [-0.6, -0.2, 0.2, 0.6]) {
    k.rod([-0.42, 0.14, z - 0.02], [-0.42, 0.14, z + 0.02], 0.075, GUNMETAL, cast, 10);
    k.box(0.12, 0.04, 0.05, -0.36, 0.12, z, GUNMETAL, cast);
  }
  k.cyl(0.018, 0.018, 0.16, -0.42, 0.17, 0, STEEL, brushed, 6);
  k.ring(0.085, 0.014, -0.42, 0.33, 0, 0x9c2230, { roughness: 0.5, metalness: 0.4 }, 14);
  k.box(0.16, 0.014, 0.016, -0.42, 0.323, 0, STEEL, brushed);
  k.box(0.016, 0.014, 0.16, -0.42, 0.323, 0, STEEL, brushed);
  return k.build();
}

/** One segment of the steel grating in front of a jet, from x = 0 to SEGMENT. */
export function buildGratingSegment(): THREE.BufferGeometry {
  const k = new PartKit();
  const mid = SEGMENT / 2;
  k.box(SEGMENT, 0.004, JET_WIDTH, mid, 0.004, 0, BLACK, dark);
  for (const side of [-1, 1]) {
    k.box(SEGMENT, 0.055, 0.05, mid, 0, side * (JET_WIDTH / 2), STEEL, brushed);
    k.box(0.09, 0.012, 0.02, mid, 0.053, side * (JET_WIDTH / 2), AMBER, { emissive: 1.6 });
    bolt(k, 0.05, 0.053, side * (JET_WIDTH / 2));
  }
  for (let i = 0; i < 5; i++) k.box(0.026, 0.024, JET_WIDTH - 0.05, 0.05 + i * 0.1, 0.022, 0, STEEL, brushed);
  for (const z of [-0.32, 0, 0.32]) k.box(SEGMENT, 0.018, 0.022, mid, 0.022, z, GUNMETAL, cast);
  return k.build();
}

/** Bolted pylon with a copper coil and an emitter head that looks along +x. */
export function buildWirePost(): THREE.BufferGeometry {
  const k = new PartKit();
  k.box(0.34, 0.03, 0.34, 0, 0, 0, GUNMETAL, cast);
  for (const x of [-0.135, 0.135]) for (const z of [-0.135, 0.135]) bolt(k, x, 0.03, z);
  k.cyl(0.07, 0.12, 0.12, 0, 0.03, 0, STEEL, brushed, 8);
  k.cyl(0.05, 0.05, 0.22, 0, 0.14, 0, GUNMETAL, cast, 10);
  for (let i = 0; i < 5; i++) k.ring(0.066, 0.017, 0, 0.17 + i * 0.038, 0, COPPER, copper, 14);
  // Head: steel clamp, ceramic insulators, copper electrode.
  k.box(0.17, 0.17, 0.15, -0.02, WIRE_HEIGHT - 0.085, 0, STEEL, brushed);
  k.box(0.1, 0.03, 0.17, -0.02, WIRE_HEIGHT + 0.085, 0, GUNMETAL, cast);
  for (const [x, r] of [
    [0.075, 0.06],
    [0.11, 0.05],
    [0.145, 0.04],
  ] as const)
    k.rod([x - 0.01, WIRE_HEIGHT, 0], [x + 0.012, WIRE_HEIGHT, 0], r, CERAMIC, { roughness: 0.45 }, 12);
  k.rod([0.06, WIRE_HEIGHT, 0], [EMITTER_REACH, WIRE_HEIGHT, 0], 0.02, COPPER, copper, 8);
  // Feed cable from the coil into the back of the head.
  k.rod([-0.13, 0.03, 0], [-0.13, 0.34, 0], 0.016, BLACK, dark, 6);
  k.rod([-0.13, 0.34, 0], [-0.08, WIRE_HEIGHT - 0.03, 0], 0.016, BLACK, dark, 6);
  return k.build();
}

/** One segment of the armoured cable on the floor between two posts, from x = 0 to SEGMENT. */
export function buildChannelSegment(): THREE.BufferGeometry {
  const k = new PartKit();
  const mid = SEGMENT / 2;
  k.box(SEGMENT, 0.012, 0.16, mid, 0, 0, GUNMETAL, cast);
  for (const z of [-0.07, 0.07]) k.box(SEGMENT, 0.028, 0.018, mid, 0, z, STEEL, brushed);
  k.box(0.07, 0.036, 0.18, mid, 0, 0, STEEL, brushed);
  for (const z of [-0.055, 0.055]) bolt(k, mid, 0.034, z);
  return k.build();
}
