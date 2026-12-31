/** The slabs of the hall as one geometry, and the still birds in front of the sky. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { casting } from '../../atmosphere';
import { castMetal } from '../props/castings';
import { HALL } from './layout';

/** What a vertex belongs to, in `aPart.z`. */
export const PART = { opening: 0, plain: 1, bird: 2, enamel: 3, brass: 4 } as const;

/** Half of a pair, to the right of the split; the left half is its mirror image. */
function halfSlab(height: number, open: boolean): THREE.BufferGeometry {
  const g = casting(open ? 'oculus' : 'blind');
  // Stretch the lintel alone so every aperture meets the same sightline.
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > 7.5) p.setY(i, y + height - 8);
  }
  g.computeVertexNormals();
  return g;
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
  return casting('swift')
    .scale(size, lift * size, 1)
    .translate(x, y, 0);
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
    const right = halfSlab(height, open);
    const left = mirrored(right.clone());
    parts.push(place(right, angle, HALL.slab, kind), place(left, angle, HALL.slab, kind));
    if (open) {
      // Missing teeth leave the vertical split open. Different gaps record each dial's wear.
      const tooth = castMetal('escapement');
      for (let j = 0; j < 18; j++) {
        const theta = (j * Math.PI) / 9;
        if (Math.abs(Math.cos(theta)) < 0.24 || (j + k * 3) % 17 === 1) continue;
        const trim = tooth.clone().rotateZ(theta).translate(0, HALL.opening.y, -0.014);
        parts.push(place(trim, angle, HALL.slab, j % 3 === 0 ? PART.brass : PART.enamel));
      }
      tooth.dispose();
    }
    // A flock behind every second opening is enough.
    if (k % 4 === 2)
      for (const b of FLOCK)
        parts.push(place(bird(b[0], b[1], b[2], b[3]), angle, HALL.view - 0.15, PART.bird));
  }
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}
