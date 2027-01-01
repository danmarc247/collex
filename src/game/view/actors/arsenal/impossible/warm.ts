/** A speck with the material of these models. It lies hidden in the scene, so the level compiles its shaders. */
import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../../../engine/forgetDrawn';
import { addContour } from '../../../ink/contour';
import { createImpossibleMaterial } from './material';

function dot(): THREE.Texture {
  const texture = new THREE.DataTexture(new Uint8Array([128, 128, 0, 255]), 1, 1);
  // Nearest-only maps omit WebGPU sampler bindings. Match the filtered GLB maps before the first equip.
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  return texture;
}

/** Same number types as in the files, or the graphics card would need another program. */
function speck(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const whole = (values: number[]) => new THREE.BufferAttribute(new Int16Array(values), 3, true);
  g.setAttribute('position', whole([0, 0, 0, 40, 0, 0, 0, 40, 0]));
  g.setAttribute('normal', whole([0, 0, 32767, 0, 0, 32767, 0, 0, 32767]));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(6), 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4));
  const all = new Uint8Array(12);
  all[0] = all[4] = all[8] = 255;
  g.setAttribute('skinWeight', new THREE.BufferAttribute(all, 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  return g;
}

export function warmImpossible(parent: THREE.Object3D): { dispose(): void } {
  const maps = { map: dot(), finish: dot(), relief: dot() };
  maps.map.colorSpace = THREE.SRGBColorSpace;
  for (const t of Object.values(maps)) t.needsUpdate = true;
  const material = createImpossibleMaterial(maps);
  const geometry = speck();
  const bone = new THREE.Bone();
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'impossible_warm';
  mesh.add(bone);
  mesh.bind(new THREE.Skeleton([bone]), new THREE.Matrix4());
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  addContour(mesh);
  parent.add(mesh);
  return {
    dispose() {
      dropDrawn(mesh);
      mesh.skeleton.dispose();
      geometry.dispose();
      material.dispose();
      for (const t of Object.values(maps)) t.dispose();
    },
  };
}
