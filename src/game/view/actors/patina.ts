/** Bind-space transfer and oxide. All assemblies, including crowds, reuse one mip chain. */
import { mix, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { entryTexture } from '../entryAssets';

let shared: THREE.Texture | undefined;
let refs = 0;
export function press(m: THREE.Material, point: Node<'vec3'>, scale: number) {
  if (typeof document === 'undefined' || !document.createElementNS) return null;
  shared ??= entryTexture(`${import.meta.env.BASE_URL}assets/field/press.webp`);
  const map = shared;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  refs++;
  function drop() {
    m.removeEventListener('dispose', drop);
    if (--refs === 0) {
      shared = undefined;
      map.dispose();
    }
  }
  m.addEventListener('dispose', drop);
  const coord = vec2(point.x.add(point.z.mul(0.69)), point.y.sub(point.z.mul(0.39)))
    .mul(scale)
    .add(vec2(0.12, 0.76));
  const ink = texture(map, coord);
  const oxide = smoothstep(0.29, 0.7, ink.r);
  // Broken patches follow the oxide field. Keep low-albedo insets dark.
  const chip = smoothstep(0.48, 0.73, ink.g).mul(oxide.mul(-0.65).add(0.8));
  return {
    rough: ink.g.sub(0.24).mul(0.56),
    apply(base: Node<'vec3'>, strength: number, printing = false) {
      const weather = base.mul(oxide.mul(0.87).add(0.39));
      const rubbed = mix(weather, weather.mul(0.38).add(vec3(0.21, 0.179, 0.147)), chip);
      const worn = printing ? mix(rubbed, vec3(0.56, 0.52, 0.43), ink.b.mul(0.67)) : rubbed;
      return mix(base, worn, strength) as Node<'vec3'>;
    },
  };
}
