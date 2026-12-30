/**
 * A landmark has a second body for far away: the same shape with a third of its triangles, worked out while
 * the Zone loads. Between both lies a wide band in which they share the pixels (`THREE.LOD.transition`).
 */
import { lodDither } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level } from '../../../../sim/level';
import type { Sim } from '../../../../sim/world/sim';
import { withContour } from '../../ink/edges';
import type { TilesetSpec } from '../tilesets';
import { createLandmarkAnchor, type LandmarkAnchorPart } from './landmarkAnchor';

/** Metres from the camera. Wide: there is one landmark, it is large, and nothing else happens to it. */
export const LANDMARK_BAND = { start: 26, end: 38 } as const;

const FAR = {
  /** Share of the triangles that stay. */
  share: 0.35,
  /** The outline moves at most by this share of the size. */
  error: 0.05,
  /** What a turned face and a changed colour count against a moved corner. */
  normal: 0.2,
  colour: 0.5,
} as const;

export interface FadingLandmark {
  /** Stands where the landmark stands. Null without a landmark. */
  readonly root: THREE.LOD | null;
  dispose(): void;
}

/** The surface of a finished landmark without its contour, simplified, with corners of its own. */
export async function farShape(near: THREE.BufferGeometry): Promise<THREE.BufferGeometry> {
  const { MeshoptSimplifier } = await import('three/addons/libs/meshopt_simplifier.module.js');
  await MeshoptSimplifier.ready;
  const position = near.getAttribute('position');
  const normal = near.getAttribute('normal');
  const colour = near.getAttribute('color');
  const line = near.getAttribute('ink');
  const surface: number[] = [];
  for (let i = 0; i < (near.index?.count ?? position.count); i++) {
    const c = near.index?.getX(i) ?? i;
    if (!line || line.getX(c) === 0) surface.push(c);
  }
  const at = new Float32Array(position.count * 3);
  const look = new Float32Array(position.count * 6);
  for (let i = 0; i < position.count; i++) {
    at.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    look.set([normal.getX(i), normal.getY(i), normal.getZ(i)], i * 6);
    if (colour) look.set([colour.getX(i), colour.getY(i), colour.getZ(i)], i * 6 + 3);
  }
  const { normal: n, colour: c } = FAR;
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(surface),
    at,
    3,
    look,
    6,
    [n, n, n, c, c, c],
    null,
    Math.floor((surface.length * FAR.share) / 3) * 3,
    FAR.error,
    ['Permissive', 'Prune'],
  );

  const far = new THREE.BufferGeometry();
  const place = new Map<number, number>();
  const index = Array.from(kept, (corner) => {
    const known = place.get(corner) ?? place.size;
    place.set(corner, known);
    return known;
  });
  for (const [name, attr] of Object.entries(near.attributes)) {
    if (name === 'ink') continue;
    const size = attr.itemSize;
    const data = new Float32Array(place.size * size);
    for (const [from, to] of place)
      for (let k = 0; k < size; k++) data[to * size + k] = attr.getComponent(from, k);
    far.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  far.setIndex(index);
  if (line) {
    const light = far.getAttribute('aEmissive');
    withContour(far, {
      skip: (i) => !!light && light.getX(i) + light.getY(i) + light.getZ(i) > 0,
    });
  }
  far.computeBoundingBox();
  far.computeBoundingSphere();
  return far;
}

/** The landmark of the Zone, ready to be added to the scene. */
export const createLandmark = async (
  level: Level,
  tileset: TilesetSpec,
  sim?: Sim,
): Promise<FadingLandmark> => fadeLandmark(await createLandmarkAnchor(level, tileset, sim));

/** Takes over a finished landmark and lets it change its body with the distance. */
export async function fadeLandmark(part: LandmarkAnchorPart): Promise<FadingLandmark> {
  const near = part.mesh;
  if (!near) return { root: null, dispose: part.dispose };
  const material = near.material as THREE.MeshStandardNodeMaterial;
  let shape: THREE.BufferGeometry;
  try {
    shape = await farShape(near.geometry);
  } catch (error) {
    part.dispose();
    throw error;
  }
  material.maskNode = lodDither();
  const far = new THREE.Mesh(shape, material);
  far.name = `${near.name}-far`;
  far.castShadow = near.castShadow;
  far.receiveShadow = near.receiveShadow;

  const root = new THREE.LOD();
  root.name = `${near.name}-levels`;
  root.transition = true;
  root.position.copy(near.position);
  root.quaternion.copy(near.quaternion);
  near.position.set(0, 0, 0);
  near.quaternion.identity();
  near.updateMatrix();
  root.addLevel(near, 0);
  // The band is the last part of the way to the distance.
  root.addLevel(far, LANDMARK_BAND.end, 1 - LANDMARK_BAND.start / LANDMARK_BAND.end);
  freezeStaticSubtree(root);

  return {
    root,
    dispose() {
      root.removeFromParent();
      shape.dispose();
      part.dispose();
    },
  };
}
