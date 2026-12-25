/** Names and collects every geometry and material of the rack, so that dispose finds them all. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { createDisposalBag, type Disposable, type DisposalBag } from '../../../../engine/disposalBag';

function trackedArray<T>(register: (item: T) => T): T[] {
  const list: T[] = [];
  const push = list.push.bind(list);
  list.push = (...items: T[]): number => {
    for (const item of items) register(item);
    return push(...items);
  };
  return list;
}

export function createRackBuildKit() {
  const bag = createDisposalBag();
  const geometries = trackedArray((geo: THREE.BufferGeometry) => bag.geometry(geo));
  const materials = trackedArray((mat: THREE.Material) => bag.material(mat));

  const trackGeo = <T extends THREE.BufferGeometry>(name: string, geo: T): T => {
    geo.name = name;
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(name: string, mat: T): T => {
    mat.name = name;
    materials.push(mat);
    return mat;
  };
  const trackInstanced = <T extends THREE.InstancedMesh>(mesh: T): T => bag.instanced(mesh);
  const trackTexture = <T extends THREE.Texture>(tex: T): T => bag.texture(tex);
  const trackRenderTarget = <T extends THREE.RenderTarget>(rt: T): T => bag.renderTarget(rt);
  const track = <T extends Disposable>(resource: T): T => bag.track(resource);
  const instancesUnder = (root: THREE.Object3D): void => bag.instancesUnder(root);

  const disposeTracked = (): void => {
    bag.dispose();
    geometries.length = 0;
    materials.length = 0;
  };

  return {
    bag,
    geometries,
    materials,
    trackGeo,
    trackMat,
    trackInstanced,
    trackTexture,
    trackRenderTarget,
    track,
    instancesUnder,
    disposeTracked,
    dispose: disposeTracked,
  };
}

export type RackBuildKit = ReturnType<typeof createRackBuildKit>;

/** Bake static parts in the local space of their parent. Each finish keeps its own uniforms. */
export function mergeRackParts(
  group: THREE.Group,
  geometries: THREE.BufferGeometry[] | DisposalBag,
  receiveShadow = false,
): void {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const sources = new THREE.Group();
  sources.add(...group.children.slice());
  sources.updateMatrixWorld(true);
  sources.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const parts = batches.get(part.material) ?? [];
    parts.push(part.geometry.applyMatrix4(part.matrixWorld));
    batches.set(part.material, parts);
  });
  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts, false);
    if (!geometry) throw new Error('Mismatched rack geometry');
    geometry.name = `${group.name}_${material.name}`;
    geometry.userData.parts = parts.map((part) => part.name);
    for (const source of parts) source.dispose();
    if (Array.isArray(geometries)) geometries.push(geometry);
    else geometries.geometry(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = geometry.name;
    mesh.castShadow = true;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  }
}
