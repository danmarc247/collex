/** One shared Material Maker sample. RG stores tangent normal XY and B stores linear roughness. */
import { normalMap, texture, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { entryTexture } from '../entryAssets';

let shared: THREE.Texture | undefined;
let holders = 0;

export function brushedAlloy(m: THREE.MeshStandardNodeMaterial) {
  if (typeof document === 'undefined' || !document.createElementNS) return null;
  shared ??= entryTexture(`${import.meta.env.BASE_URL}assets/field/alloy.webp`);
  const map = shared;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  holders++;
  function release() {
    m.removeEventListener('dispose', release);
    if (--holders === 0) {
      map.dispose();
      shared = undefined;
    }
  }
  m.addEventListener('dispose', release);
  const sample = texture(map);
  m.normalNode = normalMap(vec3(sample.rg, 1), vec2(0.24));
  return sample.b.sub(0.406);
}

/** Fixed in bind space. Pick the major face per triangle to avoid stretching across a bevel. */
export function millUV(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position'),
    n = g.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = Math.abs(n.getX(i)),
      y = Math.abs(n.getY(i)),
      z = Math.abs(n.getZ(i));
    uv[i * 2] = (x > z && x > y ? pos.getZ(i) : pos.getX(i)) * 2;
    uv[i * 2 + 1] = (y >= x && y > z ? pos.getZ(i) : pos.getY(i)) * 2;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
