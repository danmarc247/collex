/**
 * Takes the corners out of a model that nobody can see from the play camera. At its usual distance a pixel covers
 * 12 mm, so a surface that moves by less than 8 mm looks the same and costs a third to two thirds fewer triangles.
 * The files keep their full detail; this happens once while a Zone loads.
 */
import * as THREE from 'three/webgpu';

/** Metres a surface may move: in the picture, and in the shadow map, whose texels cover 35 mm. */
export const SUBPIXEL = { picture: 0.008, shadow: 0.03 } as const;

/** How much a change of light or colour counts beside a change of shape, and of the place on a texture. */
const SHADE = 0.05;
const PLACE = 1;
const COUNTS: Readonly<Record<string, number>> = {
  normal: SHADE,
  color: SHADE,
  uv: PLACE,
};

type Simplifier = typeof import('three/addons/libs/meshopt_simplifier.module.js')['MeshoptSimplifier'];
let simplifier: Simplifier | null = null;

/** Await once before `subpixel` and `shadowFaces`; without it they leave everything as it is. */
export async function prepareSubpixel(): Promise<void> {
  if (simplifier) return;
  try {
    const { MeshoptSimplifier } = await import('three/addons/libs/meshopt_simplifier.module.js');
    if (!MeshoptSimplifier.supported) return;
    await MeshoptSimplifier.ready;
    simplifier = MeshoptSimplifier;
  } catch (error) {
    console.warn('Models keep their full detail', error);
  }
}

/** The faces that are left when the surface may move by `metres`. Null when nothing can be done. */
function fewer(geometry: THREE.BufferGeometry, metres: number, shape: boolean): Uint32Array | null {
  const { index } = geometry;
  const at = geometry.getAttribute('position');
  if (!simplifier || !index || !at || index.count === 0) return null;
  const names = shape ? [] : Object.keys(geometry.attributes).filter((name) => name !== 'position');
  const weights: number[] = [];
  for (const name of names)
    for (let k = 0; k < geometry.getAttribute(name).itemSize; k++) weights.push(COUNTS[name] ?? SHADE);
  // The simplifier wants at least one attribute.
  if (weights.length === 0) weights.push(0);
  const size = weights.length;
  const positions = new Float32Array(at.count * 3);
  const attributes = new Float32Array(at.count * size);
  for (let i = 0; i < at.count; i++) {
    for (let k = 0; k < 3; k++) positions[i * 3 + k] = at.getComponent(i, k);
    let o = i * size;
    for (const name of names) {
      const attribute = geometry.getAttribute(name);
      for (let k = 0; k < attribute.itemSize; k++) attributes[o++] = attribute.getComponent(i, k);
    }
  }
  const [faces] = simplifier.simplifyWithAttributes(
    Uint32Array.from(index.array),
    positions,
    3,
    attributes,
    size,
    weights,
    null,
    0,
    metres,
    ['Permissive', 'Prune', 'ErrorAbsolute'],
  );
  return faces.length > 0 && faces.length < index.count ? faces : null;
}

/** Simplifies `geometry` in place, before its contour is drawn, and drops the corners no face uses any more. */
export function subpixel<T extends THREE.BufferGeometry>(geometry: T, metres: number = SUBPIXEL.picture): T {
  const faces = fewer(geometry, metres, false);
  if (!faces) return geometry;
  const corners = geometry.getAttribute('position').count;
  const place = new Int32Array(corners).fill(-1);
  const kept: number[] = [];
  const index = Array.from(faces, (corner) => {
    if (place[corner] === -1) place[corner] = kept.push(corner) - 1;
    return place[corner] as number;
  });
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { itemSize, normalized } = attribute;
    const Numbers = attribute.array.constructor as new (length: number) => THREE.TypedArray;
    const next = new THREE.BufferAttribute(new Numbers(kept.length * itemSize), itemSize, normalized);
    kept.forEach((corner, i) => {
      for (let k = 0; k < itemSize; k++) next.setComponent(i, k, attribute.getComponent(corner, k));
    });
    geometry.setAttribute(name, next);
  }
  geometry.setIndex(index);
  geometry.boundingBox = null;
  geometry.boundingSphere = null;
  return geometry;
}

/**
 * The faces of `geometry` for the shadow pass alone, where only the outline counts. Of a figure of many `parts` (the
 * number of each corner's part) every part is taken by itself: they move, and lie across each other in the geometry.
 */
export function shadowFaces(
  geometry: THREE.BufferGeometry,
  parts?: (corner: number) => number,
): THREE.BufferAttribute | null {
  const faces = parts ? byPart(geometry, parts) : fewer(geometry, SUBPIXEL.shadow, true);
  return faces && new THREE.BufferAttribute(faces, 1);
}

function byPart(geometry: THREE.BufferGeometry, parts: (corner: number) => number): Uint32Array | null {
  const { index } = geometry;
  const at = geometry.getAttribute('position');
  if (!simplifier || !index) return null;
  const groups = new Map<number, number[]>();
  for (let i = 0; i < index.count; i++) {
    const corner = index.getX(i);
    const part = parts(corner);
    const group = groups.get(part);
    if (group) group.push(corner);
    else groups.set(part, [corner]);
  }
  const all: number[] = [];
  for (const group of groups.values()) {
    const corners = [...new Set(group)];
    const place = new Map(corners.map((corner, i) => [corner, i]));
    const part = new THREE.BufferGeometry();
    const position = corners.flatMap((corner) => [at.getX(corner), at.getY(corner), at.getZ(corner)]);
    part.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    part.setIndex(group.map((corner) => place.get(corner) as number));
    const faces = fewer(part, SUBPIXEL.shadow, true);
    if (faces) for (const i of faces) all.push(corners[i] as number);
    else for (const corner of group) all.push(corner);
  }
  return all.length < index.count ? Uint32Array.from(all) : null;
}

/** Draws `mesh` with `faces` in the shadow pass and with its own everywhere else. What it did there before stays. */
export function castWith(mesh: THREE.Mesh, faces: THREE.BufferAttribute): void {
  const { geometry } = mesh;
  const own = geometry.index;
  const { onBeforeShadow, onAfterShadow } = mesh;
  mesh.onBeforeShadow = (...args) => {
    onBeforeShadow.apply(mesh, args);
    geometry.index = faces;
  };
  mesh.onAfterShadow = (...args) => {
    onAfterShadow.apply(mesh, args);
    geometry.index = own;
  };
}
