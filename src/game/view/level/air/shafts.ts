/**
 * Light shafts: soft volumetric-looking cones under flood, sodium and tube lights.
 *
 * Open cones, additive, brightest where the surface faces the camera (the thick middle of the
 * volume) and near the lamp, fading toward the floor, with slow drifting noise for haze. One
 * InstancedMesh; colour and flicker per instance.
 */
import {
  attribute,
  cameraPosition,
  dot,
  mx_noise_float,
  normalize,
  normalWorld,
  positionWorld,
  smoothstep,
  uv,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createAdditiveMaterial } from '../../../../engine/materials/additive';
import type { Level } from '../../../../sim/level/schema';
import { SHAFTS } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { pickLights, SHAFT_KINDS } from './lightPicks';

export interface AirPart {
  readonly mesh: THREE.Mesh | null;
  update(levels: Float32Array): void;
  dispose(): void;
}

export const NO_AIR: AirPart = { mesh: null, update() {}, dispose() {} };

export function createShafts(level: Level, u: LevelUniforms): AirPart {
  const picks = pickLights(level, SHAFT_KINDS);
  if (picks.length === 0) return NO_AIR;
  const geo = new THREE.CylinderGeometry(0.12, 1, 1, 20, 1, true);
  geo.translate(0, -0.5, 0);
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(picks.length * 3), 3);
  const lvl = new THREE.InstancedBufferAttribute(new Float32Array(picks.length).fill(1), 1);
  lvl.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aTint', tint);
  geo.setAttribute('aLevel', lvl);
  const mat = createAdditiveMaterial('light-shafts');
  const view = normalize(cameraPosition.sub(positionWorld));
  const facing = dot(normalWorld, view).abs().pow(1.6);
  const v = uv().y; // 1 at the lamp, 0 at the floor
  const along = smoothstep(0.0, 0.7, v).mul(smoothstep(1.0, 0.9, v).mul(0.6).add(0.4));
  const haze = mx_noise_float(
    vec3(
      positionWorld.x.mul(0.9),
      positionWorld.y.mul(0.6).sub(u.airTime.mul(0.25)),
      positionWorld.z.mul(0.9),
    ),
  )
    .mul(0.45)
    .add(0.7);
  mat.colorNode = attribute('aTint', 'vec3')
    .mul(attribute('aLevel', 'float'))
    .mul(facing)
    .mul(along)
    .mul(haze)
    .mul(SHAFTS.gain);
  const mesh = new THREE.InstancedMesh(geo, mat, picks.length);
  mesh.name = 'light-shafts';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  picks.forEach((li, i) => {
    const l = level.lights[li];
    if (!l) return;
    const h = Math.max(0.5, l.y - 0.1);
    const r = Math.max(0.6, h * SHAFTS.spread * (l.kind === 'tube' ? 0.8 : 1));
    m.makeScale(r, h, r).setPosition(l.x, l.y - 0.1, l.z);
    mesh.setMatrixAt(i, m);
    c.setHex(l.color);
    const k = Math.min(2.5, l.intensity);
    tint.setXYZ(i, c.r * k, c.g * k, c.b * k);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return {
    mesh,
    update(levels) {
      const arr = lvl.array as Float32Array;
      for (let i = 0; i < picks.length; i++) arr[i] = levels[picks[i] ?? 0] ?? 1;
      lvl.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      mesh.dispose();
    },
  };
}
