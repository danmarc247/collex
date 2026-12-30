/**
 * The contour: the back of a shape, moved outwards by a line's width and a little away from the camera, in
 * the colour of ink. It is geometry, so it is as smooth as every other edge, does not crawl, and needs no
 * full-screen pass. Its width follows the picture, not the distance, and swells and thins like a pen line.
 */
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  Fn,
  float,
  If,
  mix,
  modelWorldMatrix,
  normalLocal,
  output,
  positionGeometry,
  positionLocal,
  select,
  sin,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { CONTOUR, edgesOf } from './edges';
import { contoursOn, INK, inkLine } from './look';

type F = Node<'float'>;
type V = Node<'vec3'>;

/** 1 / tan(half the field of view): the second number on the diagonal of the projection. */
const lens = (): F => cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y as unknown as F;

/** Metres that one pixel of a picture 1080 high covers at `depth` metres. */
export const pixelAt = (depth: F): F => depth.mul(2 / 1080).div(lens()) as F;

/** Swells and thins along the line. It hangs on the shape, so it does not run while the shape moves. */
function hand(): F {
  const p = positionGeometry.mul(vec3(11, 17, 13));
  const wave = sin(p.x.add(p.y))
    .add(sin(p.z.sub(p.y.mul(0.6)).add(1.7)))
    .mul(0.5);
  return float(1).add(wave.mul(INK.uneven)) as F;
}

/** Where a corner of the contour lies in the world. `out`: direction of its outline, any length above 0. */
export function inkPlace(world: V, out: V, width: F): V {
  const toEye = cameraPosition.sub(world);
  const depth = toEye.length();
  const eye = toEye.div(depth);
  const normal = out.div(out.length().max(1e-6));
  const side = normal.sub(eye.mul(normal.dot(eye)));
  const weight = mix(float(INK.heavy), float(INK.light), normal.y.mul(0.5).add(0.5));
  const wide = pixelAt(depth as unknown as F)
    .mul(INK.px)
    .mul(hand())
    .mul(weight)
    .min(INK.most)
    .mul(width)
    .mul(inkLine);
  return world.add(side.div(side.length().max(0.3)).mul(wide)).sub(eye.mul(INK.behind)) as unknown as V;
}

/**
 * Lets `material` draw the contour that `withContour` put into its geometry. `place` is where a corner of
 * the surface goes, if the material moves it; the object itself must then stand at the origin.
 */
export function drawContour(material: THREE.MeshStandardNodeMaterial): void {
  const line = attribute<'float'>(CONTOUR, 'float') as unknown as F;
  const surface = (material.positionNode ?? positionLocal) as unknown as V;
  const shadow = (material.castShadowPositionNode ?? surface) as unknown as V;
  material.positionNode = Fn(() => {
    // First the surface: a material that moves it may turn the normals on the way.
    const at = surface.toVar();
    // A part that is not there has no direction.
    If(line.greaterThan(0).and(normalLocal.dot(normalLocal).greaterThan(0.01)), () => {
      at.assign(localInk(at, line));
    });
    return at;
  })() as unknown as V;
  // The contour throws no shadow: all its corners fall into one point.
  material.castShadowPositionNode = select(line.greaterThan(0), vec3(0), shadow) as unknown as V;
  const shown = (material.outputNode ?? output) as unknown as Node<'vec4'>;
  material.outputNode = select(varying(line).greaterThan(0), vec4(...INK.tone, 1), shown);
}

/** `inkPlace` in the space of the object, which stands upright and is scaled evenly. */
function localInk(at: V, line: F): V {
  const world = modelWorldMatrix.mul(vec4(at, 1)).xyz as unknown as V;
  const out = modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz as unknown as V;
  const step = inkPlace(world, out, line).sub(world);
  const [x, y, z] = [vec4(1, 0, 0, 0), vec4(0, 1, 0, 0), vec4(0, 0, 1, 0)].map(
    (axis) => modelWorldMatrix.mul(axis).xyz,
  ) as unknown as [V, V, V];
  const size = x.dot(x);
  return at.add(vec3(step.dot(x), step.dot(y), step.dot(z)).div(size)) as unknown as V;
}

let pen: THREE.MeshBasicNodeMaterial | null = null;

/** The one material of all contours that are drawn on their own. */
function penMaterial(): THREE.MeshBasicNodeMaterial {
  if (pen) return pen;
  pen = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  pen.name = 'ink-contour';
  pen.colorNode = vec3(...INK.tone);
  const world = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz as unknown as V;
  const out = modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz as unknown as V;
  const line = attribute<'float'>(CONTOUR, 'float') as unknown as F;
  pen.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(inkPlace(world, out, line), 1));
  return pen;
}

const shells = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** Shares all numbers of `source` but the normals, also the part of it that is drawn. Goes when it goes. */
function shellOf(source: THREE.BufferGeometry, metres: number): THREE.BufferGeometry {
  const known = shells.get(source);
  if (known) return known;
  const { out, width } = edgesOf(source, { metres });
  const shell = new THREE.BufferGeometry();
  for (const name of ['position', 'skinIndex', 'skinWeight'] as const) {
    const attr = source.getAttribute(name);
    if (attr) shell.setAttribute(name, attr);
  }
  shell.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  shell.setAttribute(CONTOUR, new THREE.BufferAttribute(width, 1));
  shell.setIndex(source.index);
  shell.drawRange = source.drawRange;
  shell.boundingSphere = source.boundingSphere;
  shells.set(source, shell);
  const drop = () => {
    source.removeEventListener('dispose', drop);
    shells.delete(source);
    shell.dispose();
  };
  source.addEventListener('dispose', drop);
  return shell;
}

const OWN = 'inkContour';
export const isContour = (o: THREE.Object3D): boolean => o.userData[OWN] === true;

/**
 * Draws the contour of `mesh` as a second drawing below it, for shapes whose geometry others use as well
 * (the hero and the bosses). Does nothing on tiers without contours. `metres`: length of one unit.
 */
export function addContour(mesh: THREE.Mesh, metres = 1): void {
  if (!contoursOn()) return;
  const geometry = shellOf(mesh.geometry, metres);
  let line: THREE.Mesh;
  if (mesh instanceof THREE.SkinnedMesh) {
    const skinned = new THREE.SkinnedMesh(geometry, penMaterial());
    skinned.bindMode = mesh.bindMode;
    skinned.bind(mesh.skeleton, mesh.bindMatrix);
    skinned.boundingSphere = mesh.boundingSphere;
    line = skinned;
  } else line = new THREE.Mesh(geometry, penMaterial());
  line.name = `${mesh.name}_ink`;
  line.userData[OWN] = true;
  line.frustumCulled = mesh.frustumCulled;
  mesh.add(line);
}
