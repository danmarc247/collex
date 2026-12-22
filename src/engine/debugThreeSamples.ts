import {
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  Raycaster,
  REVISION,
  TorusKnotGeometry,
  Vector3,
} from 'three/webgpu';
import { pulseHitSquash } from './gsapThree';
import { buildMeshBvh, disposeMeshBvh } from './physics/bvh';

export const rendererRevision = REVISION;

export function sampleHitSquash(): void {
  pulseHitSquash(new Object3D(), 1, true);
}

export function sampleBvh() {
  const geo = new TorusKnotGeometry(1, 0.3, 200, 32);
  const mesh = new Mesh(geo, new MeshBasicNodeMaterial());
  const t0 = performance.now();
  buildMeshBvh(geo);
  const t1 = performance.now();
  const ray = new Raycaster();
  let hits = 0;
  for (let i = 0; i < 500; i++) {
    const a = (i / 500) * Math.PI * 2;
    ray.set(new Vector3(Math.cos(a) * 4, 0, Math.sin(a) * 4), new Vector3(-Math.cos(a), 0, -Math.sin(a)));
    if (ray.intersectObject(mesh, false).length > 0) hits++;
  }
  const t2 = performance.now();
  disposeMeshBvh(geo);
  geo.dispose();
  mesh.material.dispose();
  return {
    ok: true,
    text: `${geo.index ? geo.index.count / 3 : 0} triangles: BVH built in ${(t1 - t0).toFixed(1)} ms, 500 rays in ${(t2 - t1).toFixed(1)} ms, ${hits} hits`,
  };
}
