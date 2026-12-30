/** Gives a landmark its hoses, its two finishes and the drawn look, and lets the walls be grown over. */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level';
import type { Sim } from '../../../../sim/world/sim';
import { withContour } from '../../ink/edges';
import { twoFinishes } from '../../ink/finishes';
import { inked } from '../../ink/hatch';
import { contoursOn, sparingly } from '../../ink/look';
import type { ZonePalette } from '../harmony/zonePalettes';
import { keepClear } from '../litter/keepClear';
import { footRoots, mountGrowth } from './growth';
import { growthSites, isOpen, type Spot } from './sites';

/** Both shapes in one, with the attributes of the first. Files may hold packed numbers. */
function joined(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, first] of Object.entries(a.attributes)) {
    const second = b.getAttribute(name);
    const size = first.itemSize;
    const data = new Float32Array((first.count + second.count) * size);
    [first, second].forEach((attr, k) => {
      for (let i = 0; i < attr.count; i++)
        for (let c = 0; c < size; c++)
          data[(i + k * first.count) * size + c] = c < attr.itemSize ? attr.getComponent(i, c) : 1;
    });
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Takes over `geometry` and returns the one to draw. Without `palette` the model has pictures, no finishes. */
export function dressLandmark(
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardNodeMaterial,
  level: Level,
  place: Spot & { readonly rotY: number },
  palette: ZonePalette | null,
  sim?: Sim,
): THREE.BufferGeometry {
  let shape = geometry;
  if (palette) {
    const open = (x: number, z: number) => isOpen(level, x, z);
    const roots = footRoots(level.seed, place, geometry, palette, open, sim ? keepClear(sim) : []);
    if (roots) {
      shape = joined(geometry, roots);
      geometry.dispose();
      roots.dispose();
    }
  }
  const light = shape.getAttribute('aEmissive');
  const skip = (i: number) => !!light && light.getX(i) + light.getY(i) + light.getZ(i) > 0;
  if (palette) twoFinishes(shape, { name: 'aPbr', skip });
  if (contoursOn()) withContour(shape, { skip });
  inked(material);
  return shape;
}

/** Growth beside the service fittings and behind the landmark. Nothing on tiers without a landmark. */
export function growAtWalls(
  sim: Sim,
  fittings: readonly Spot[],
  landmark: { readonly root: THREE.Object3D | null } | null,
  palette: ZonePalette,
): THREE.InstancedMesh[] {
  if (!landmark) return [];
  const faces = growthSites(sim.level, fittings, landmark.root?.position ?? null, keepClear(sim));
  // Every second fitting where triangles are short.
  const mesh = mountGrowth(sparingly() ? faces.filter((_, i) => i % 2 === 0) : faces, palette);
  return mesh ? [mesh] : [];
}
