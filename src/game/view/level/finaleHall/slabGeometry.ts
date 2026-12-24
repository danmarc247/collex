/** The slabs of the hall as one geometry, and the still birds in front of the sky. */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { HALL } from './layout';

/** What a vertex belongs to, in `aPart.z`. */
export const PART = { opening: 0, plain: 1, bird: 2 } as const;

/** Half of a pair, to the right of the split; the left half is its mirror image. */
function halfSlab(height: number, open: boolean): THREE.BufferGeometry {
  const { split, width, ground, thickness } = HALL;
  const { y, radius, slotIn, slotOut } = HALL.opening;
  const inner = split / 2;
  const outer = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(inner, ground);
  shape.lineTo(outer, ground);
  shape.lineTo(outer, height);
  shape.lineTo(inner, height);
  if (open) {
    const a = Math.acos(inner / radius);
    shape.absarc(0, y, radius, a, -a, true);
    const reach = (70 * Math.PI) / 180;
    const slot = new THREE.Path();
    slot.absarc(0, y, slotOut, -reach, reach, false);
    slot.absarc(0, y, slotIn, reach, -reach, true);
    slot.closePath();
    shape.holes.push(slot);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 20 });
}

/** `aPart`: place across the pair, height before sinking, kind. `aOut`: direction away from the chair. */
function place(g: THREE.BufferGeometry, angle: number, distance: number, part: number): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  const pos = flat.getAttribute('position');
  const aPart = new Float32Array(pos.count * 3);
  const aOut = new Float32Array(pos.count * 2);
  const out = [Math.sin(angle), Math.cos(angle)] as const;
  for (let i = 0; i < pos.count; i++) {
    aPart.set([pos.getX(i), pos.getY(i), part], i * 3);
    aOut.set(out, i * 2);
  }
  flat.deleteAttribute('uv');
  flat.setAttribute('aPart', new THREE.BufferAttribute(aPart, 3));
  flat.setAttribute('aOut', new THREE.BufferAttribute(aOut, 2));
  flat.translate(0, 0, distance).rotateY(angle).translate(HALL.centre.x, 0, HALL.centre.z);
  if (flat !== g) g.dispose();
  return flat;
}

const mirrored = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const m = g.index ? g.toNonIndexed() : g;
  const pos = m.getAttribute('position');
  const nrm = m.getAttribute('normal');
  // Mirror, then swap two corners of each triangle so that its front stays outside.
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
    nrm.setX(i, -nrm.getX(i));
  }
  for (const a of [pos, nrm])
    for (let i = 0; i < a.count; i += 3) {
      const [x, y, z] = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, x, y, z);
    }
  if (m !== g) g.dispose();
  return m;
};

/** A bird as two thin wings, seen from inside the hall. */
function bird(x: number, y: number, size: number, lift: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const wing = (s: number) => [
    x,
    y,
    0,
    x + s * size,
    y + lift * size,
    0,
    x + s * size * 0.45,
    y + lift * size * 0.75 + 0.03,
    0,
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...wing(1), ...wing(-1)], 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      [0, 1, 2, 3, 4, 5].flatMap(() => [0, 0, -1]),
      3,
    ),
  );
  return g;
}

/** Birds behind an opening: place across it, height, half span, lift of the wings. */
const FLOCK = [
  [-0.7, 3.3, 0.16, 0.5],
  [-0.2, 3.6, 0.13, 0.35],
  [0.35, 3.2, 0.15, 0.6],
  [0.85, 3.5, 0.11, 0.4],
] as const;

export function buildHallGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < HALL.pairs; k++) {
    const angle = (k * 2 * Math.PI) / HALL.pairs;
    const open = k % 2 === 0;
    const height = HALL.heights[k % HALL.heights.length] as number;
    const kind = open ? PART.opening : PART.plain;
    parts.push(place(halfSlab(height, open), angle, HALL.slab, kind));
    parts.push(place(mirrored(halfSlab(height, open)), angle, HALL.slab, kind));
    // A flock behind every second opening is enough.
    if (k % 4 === 2)
      for (const b of FLOCK)
        parts.push(place(bird(b[0], b[1], b[2], b[3]), angle, HALL.view - 0.15, PART.bird));
  }
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}
