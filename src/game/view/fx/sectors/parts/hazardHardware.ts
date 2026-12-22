/**
 * Hardware of the floor hazards in Sectors IV and V. It is set into the floor and stays below 13 cm,
 * because the player walks over it. Front is +z.
 */
import type * as THREE from 'three/webgpu';
import { PartKit } from '../../../level/kit/partKit';
import { buildDevices } from './devices';
import { AMBER, BLACK, bolt, brushed, COPPER, cast, copper, dark, GUNMETAL, lamp, STEEL } from './metal';

const paint = { roughness: 0.7 };

/** One of the housings on the edge of a circle, with the lamp that counts the warning. */
function housing(): THREE.BufferGeometry {
  const k = new PartKit();
  k.box(0.92, 0.05, 0.34, 0, 0, 0, GUNMETAL, cast);
  k.box(0.8, 0.035, 0.24, 0, 0.05, 0, STEEL, brushed);
  k.box(0.56, 0.03, 0.12, 0, 0.082, 0, 0xffffff, lamp);
  for (const side of [-1, 1]) {
    k.box(0.05, 0.05, 0.3, side * 0.36, 0.05, 0, GUNMETAL, cast);
    for (const z of [-0.12, 0.12]) bolt(k, side * 0.43, 0.05, z);
  }
  return k.build();
}

/** Big flush lamp behind six blades. */
function iris(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.72, 0.8, 0.05, 0, 0, 0, GUNMETAL, cast, 12);
  k.ring(0.62, 0.05, 0, 0.06, 0, STEEL, brushed, 18);
  k.cyl(0.36, 0.42, 0.05, 0, 0.05, 0, 0xffffff, lamp, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    k.box(0.4, 0.02, 0.2, Math.sin(a) * 0.46, 0.085, Math.cos(a) * 0.46, STEEL, {
      ...brushed,
      rot: [0, a + 0.5, 0],
    });
    bolt(k, Math.sin(a + 0.26) * 0.7, 0.05, Math.cos(a + 0.26) * 0.7);
  }
  return k.build();
}

/** Floor plate of 1 m with an open, lit cross: it hits. */
function grille(): THREE.BufferGeometry {
  const k = new PartKit();
  k.box(0.94, 0.03, 0.94, 0, 0, 0, BLACK, dark);
  for (const side of [-1, 1]) {
    k.box(0.94, 0.05, 0.07, 0, 0, side * 0.435, GUNMETAL, cast);
    k.box(0.07, 0.05, 0.94, side * 0.435, 0, 0, GUNMETAL, cast);
    k.box(1.02, 0.03, 0.1, 0, 0.03, 0, 0xffffff, { ...lamp, rot: [0, (side * Math.PI) / 4, 0] });
  }
  k.cyl(0.13, 0.15, 0.05, 0, 0.03, 0, STEEL, brushed, 8);
  return k.build();
}

/** The same plate, closed: cover. */
function cover(): THREE.BufferGeometry {
  const k = new PartKit();
  k.box(0.94, 0.03, 0.94, 0, 0, 0, STEEL, brushed);
  k.box(0.7, 0.012, 0.7, 0, 0.03, 0, GUNMETAL, cast);
  for (const x of [-0.41, 0.41]) for (const z of [-0.41, 0.41]) bolt(k, x, 0.03, z);
  return k.build();
}

/** Round grate over a lit shaft, with four nozzles. */
function vent(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.78, 0.84, 0.05, 0, 0, 0, GUNMETAL, cast, 12);
  k.cyl(0.62, 0.62, 0.02, 0, 0.05, 0, 0xffffff, lamp, 12);
  for (const x of [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45]) {
    const len = 2 * Math.sqrt(0.62 ** 2 - x ** 2);
    k.box(0.06, 0.05, len, x, 0.055, 0, STEEL, brushed);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.cyl(0.05, 0.08, 0.07, Math.sin(a) * 0.72, 0.05, Math.cos(a) * 0.72, COPPER, copper, 8);
  }
  return k.build();
}

/** Six-sided floor plate with a cable duct; seven of them cover an overloaded floor. */
function slab(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(1.04, 1.06, 0.045, 0, 0, 0, GUNMETAL, cast, 6);
  k.cyl(0.8, 0.8, 0.012, 0, 0.045, 0, STEEL, brushed, 6);
  k.box(0.09, 0.015, 1.3, 0, 0.055, 0, 0xffffff, lamp);
  for (const x of [-0.42, 0.42]) k.box(0.05, 0.03, 0.9, x, 0.05, 0, COPPER, copper);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    bolt(k, Math.sin(a) * 0.9, 0.045, Math.cos(a) * 0.9);
  }
  return k.build();
}

/** Three stacked rings around a lens: sends a ring outwards. */
function projector(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.8, 0.88, 0.04, 0, 0, 0, GUNMETAL, cast, 16);
  k.ring(0.72, 0.035, 0, 0.055, 0, COPPER, copper, 20);
  k.ring(0.54, 0.035, 0, 0.065, 0, STEEL, brushed, 18);
  k.ring(0.63, 0.02, 0, 0.05, 0, 0xffffff, lamp, 18);
  k.cyl(0.3, 0.42, 0.06, 0, 0.04, 0, STEEL, brushed, 12);
  k.cyl(0.18, 0.2, 0.03, 0, 0.098, 0, 0xffffff, lamp, 12);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.box(0.12, 0.05, 0.3, Math.sin(a) * 0.68, 0.04, Math.cos(a) * 0.68, GUNMETAL, {
      ...cast,
      rot: [0, a, 0],
    });
  }
  return k.build();
}

/** Electrode in a copper winding. */
function node(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.26, 0.3, 0.05, 0, 0, 0, GUNMETAL, cast, 8);
  for (const [r, y] of [
    [0.21, 0.06],
    [0.18, 0.09],
  ] as const)
    k.ring(r, 0.022, 0, y, 0, COPPER, copper, 12);
  k.cyl(0.11, 0.14, 0.07, 0, 0.05, 0, 0xffffff, lamp, 8);
  k.box(0.12, 0.012, 0.05, 0, 0.05, 0.25, AMBER, paint);
  return k.build();
}

const OWN = { housing, iris, grille, cover, vent, slab, projector, node } as const;

export type HazardPart = keyof typeof OWN | 'ice' | 'chevron';

export const HAZARD_PARTS = [
  'housing',
  'iris',
  'grille',
  'cover',
  'vent',
  'slab',
  'projector',
  'node',
  'ice',
  'chevron',
] as const satisfies readonly HazardPart[];

export function buildHazardParts(): Record<HazardPart, THREE.BufferGeometry> {
  const shared = buildDevices('ice', 'chevron');
  return Object.fromEntries(
    HAZARD_PARTS.map((name) => [name, name === 'ice' || name === 'chevron' ? shared[name] : OWN[name]()]),
  ) as Record<HazardPart, THREE.BufferGeometry>;
}
