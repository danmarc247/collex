/**
 * The rack's own light: thin rails between the bays and one along the canopy. They are part of the frame, the
 * wall behind the weapons and the outlines of the weapons catch their light in the shader. No lamp, no extra draw.
 */
import {
  abs,
  attribute,
  clamp,
  color,
  float,
  fract,
  normalLocal,
  positionLocal,
  pow,
  smoothstep,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import { SLOT_COUNT, SLOT_SPACING } from './layout.data';

type F = Node<'float'>;
type V = Node<'vec3'>;

const { light, metal } = ZONE_PALETTES.projection_sanctuary;

export const RAIL_LOOK = {
  /** Light of the rails themselves, on the wall right beside them, and on the edges of the weapons. */
  rail: 1.5,
  wall: 0.5,
  edge: 0.42,
  /** Metres from a rail to where its light on the wall is gone. */
  reach: 0.2,
} as const;

/** Middle, size. Between two bays each, one of them short because its lower half is dead. */
const RAILS: readonly (readonly [at: readonly number[], size: readonly number[]])[] = [
  ...Array.from({ length: SLOT_COUNT + 1 }, (_, i) => {
    const x = (i - SLOT_COUNT / 2) * SLOT_SPACING;
    return i === 4
      ? ([
          [x, 1.45, -0.07],
          [0.022, 0.9, 0.02],
        ] as const)
      : ([
          [x, 1.12, -0.07],
          [0.022, 1.56, 0.02],
        ] as const);
  }),
  [
    [-0.32, 2.012, 0.337],
    [1.44, 0.02, 0.014],
  ],
  [
    [0.74, 2.012, 0.337],
    [0.42, 0.02, 0.014],
  ],
];

/** The rails with the same data per corner as `like`, so that both merge into one drawing. */
export function buildRails(like: THREE.BufferGeometry): THREE.BufferGeometry[] {
  return RAILS.map(([at, size], n) => {
    const box = new THREE.BoxGeometry(...(size as [number, number, number]));
    box.translate(...(at as [number, number, number]));
    const rail = like.index ? box : box.toNonIndexed();
    if (rail !== box) box.dispose();
    const count = rail.getAttribute('position').count;
    for (const name of Object.keys(rail.attributes)) if (!like.hasAttribute(name)) rail.deleteAttribute(name);
    for (const [name, { itemSize }] of Object.entries(like.attributes))
      if (!rail.hasAttribute(name))
        rail.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * itemSize), itemSize));
    rail.getAttribute('glow').array.fill(1);
    rail.name = `rack_rail_${n}`;
    return rail;
  });
}

/** Light of the rails on the frame material: only their own corners glow. */
export const railLight = (): V =>
  color(light).mul(attribute<'float'>('glow', 'float')).mul(RAIL_LOOK.rail) as unknown as V;

/** What the wall behind the weapons catches: strong beside a rail, gone in the middle of a bay. */
export function wallLight(): V {
  const p = positionLocal;
  const bay = fract(p.x.div(SLOT_SPACING).add(SLOT_COUNT / 2)) as unknown as F;
  const away = bay.min(bay.oneMinus()).mul(SLOT_SPACING);
  const near = pow(clamp(float(1).sub(away.div(RAIL_LOOK.reach)), 0, 1), 1.5)
    .mul(0.7)
    .add(0.3);
  const wall = smoothstep(-0.06, -0.08, p.z)
    .mul(smoothstep(0.15, 0.4, p.y))
    .mul(smoothstep(2, 1.8, p.y))
    .mul(clamp(normalLocal.z, 0, 1));
  return color(metal).mul(near).mul(wall).mul(RAIL_LOOK.wall) as unknown as V;
}

/** What the sides of the weapons catch, so that each one has a lit outline, also while it is locked. */
export function edgeLight(): V {
  const side = pow(float(1).sub(abs(normalLocal.z)), 2);
  return color(light).mul(side).mul(RAIL_LOOK.edge) as unknown as V;
}
