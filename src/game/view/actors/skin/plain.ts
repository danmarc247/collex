/** The crowd version of a skinned body: it shares the draw call of the full one and shows no relief. */
import * as THREE from 'three/webgpu';
import { SKIN } from './surface';

/**
 * A batch takes only geometries with the same attributes. The crowd files carry no place on the maps, so that the
 * low tier needs none. Here every vertex gets the first texel of the maps, which is flat, open and clean.
 */
export function wearPlain(full: THREE.BufferGeometry, crowd: THREE.BufferGeometry): void {
  for (const name of ['uv', SKIN]) {
    const model = full.getAttribute(name);
    if (!model || crowd.hasAttribute(name)) continue;
    const count = crowd.getAttribute('position').count;
    const array = model.normalized
      ? new Uint16Array(count * model.itemSize)
      : new Float32Array(count * model.itemSize);
    crowd.setAttribute(name, new THREE.BufferAttribute(array, model.itemSize, model.normalized));
  }
}
