/** Draws the light bars: a dark housing on a foot, and a still strip of light. One draw call. */
import { attribute, mix, normalLocal, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { glowsLikeALamp } from '../../../../engine/glow';
import type { ZonePalette } from '../harmony/zonePalettes';
import type { LightBar } from './lightBars';
import type { TowerRow } from './towerTable';

/** Boxes in metres: centre, size, and whether it shines. Height 1 is the height of the bar. */
const BOXES: readonly (readonly [number, number, number, number, number, number, 0 | 1])[] = [
  [0, 0.05, 0, 0.42, 0.1, 0.42, 0],
  [0, 0.52, 0, 0.17, 0.96, 0.12, 0],
  [0, 0.55, 0.075, 0.07, 0.84, 0.04, 1],
  [0, 0.55, -0.075, 0.07, 0.84, 0.04, 1],
];

function barShape(height: number): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const position: number[] = [];
  const normal: number[] = [];
  const shine: number[] = [];
  for (const [x, y, z, w, h, d, light] of BOXES) {
    const foot = y < 0.1;
    const box = new THREE.BoxGeometry(w, foot ? h : h * height, d).toNonIndexed();
    box.translate(x, foot ? y : y * height, z);
    position.push(...box.getAttribute('position').array);
    normal.push(...box.getAttribute('normal').array);
    for (let i = 0; i < box.getAttribute('position').count; i++) shine.push(light);
    box.dispose();
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('aShine', new THREE.Float32BufferAttribute(shine, 1));
  return out;
}

export interface BarsPart {
  readonly mesh: THREE.InstancedMesh;
  dispose(): void;
}

export function createBars(
  bars: readonly LightBar[],
  spec: NonNullable<TowerRow['bars']>,
  palette: ZonePalette,
): BarsPart | null {
  if (bars.length === 0) return null;
  const geometry = barShape(spec.height);
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.6 });
  material.name = 'light-bars';
  const shine = attribute('aShine', 'float');
  const housing = new THREE.Color(palette.second);
  const light = new THREE.Color(palette[spec.hue]);
  const [dark, bright] = [vec4(housing.r, housing.g, housing.b, 1), vec4(light.r, light.g, light.b, 1)];
  material.colorNode = mix(dark, bright.mul(0.2), shine);
  material.emissiveNode = bright.rgb.mul(shine).mul(normalLocal.z.abs().mul(0.7).add(0.3)).mul(2.6);
  glowsLikeALamp(material);
  const mesh = new THREE.InstancedMesh(geometry, material, bars.length);
  mesh.name = 'light-bars';
  mesh.castShadow = true;
  const at = new THREE.Object3D();
  bars.forEach((bar, i) => {
    at.position.set(bar.x, 0, bar.z);
    at.rotation.y = bar.yaw;
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  });
  mesh.computeBoundingSphere();
  return {
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
