/**
 * Lamp halos: wet air glowing around bright fixtures (mist lit from inside).
 *
 * A camera-facing soft sprite per lamp, broken up by drifting noise so the haze visibly moves
 * through the light. Flickers with its lamp. Mid and high tiers. One draw call.
 */
import { attribute, mx_noise_float, positionWorld, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { sphericalBillboard } from '../../../../engine/fx/billboard';
import { softDisc } from '../../../../engine/fx/glow';
import { createAdditiveMaterial } from '../../../../engine/materials/additive';
import type { Level } from '../../../../sim/level/schema';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { HALO_KINDS, pickLights } from './lightPicks';
import { type AirPart, NO_AIR } from './shafts';

export function createHalos(level: Level, u: LevelUniforms): AirPart {
  const picks = pickLights(level, HALO_KINDS);
  if (picks.length === 0) return NO_AIR;
  const batch = new QuadBatch(picks.length, [
    { name: 'aAnchor', size: 4 },
    { name: 'aTint', size: 3 },
    { name: 'aLevel', size: 1, dynamic: true },
  ]);
  const c = new THREE.Color();
  picks.forEach((li, i) => {
    const l = level.lights[li];
    if (!l) return;
    c.setHex(l.color);
    const k = Math.min(2.5, l.intensity);
    batch.set(
      'aAnchor',
      i,
      l.x,
      l.kind === 'barrel_fire' ? 1.3 : l.y,
      l.z,
      Math.min(4.5, 1.2 + l.radius * 0.35),
    );
    batch.set('aTint', i, c.r * k, c.g * k, c.b * k);
    batch.set('aLevel', i, 1);
  });
  const a = attribute('aAnchor', 'vec4');
  const corner = cornerAttr();
  const mat = createAdditiveMaterial('lamp-halos');
  mat.positionNode = sphericalBillboard(a.xyz, vec2(corner.x, corner.y.sub(0.5)), a.w);
  const shape = softDisc(vec2(corner.x.add(0.5), corner.y), 1.8);
  const p = positionWorld;
  const n = mx_noise_float(
    vec3(p.x.mul(0.8).add(u.airTime.mul(0.3)), p.y.mul(0.8), p.z.mul(0.8).sub(u.airTime.mul(0.15))),
  )
    .mul(0.5)
    .add(0.6);
  mat.colorNode = attribute('aTint', 'vec3')
    .mul(attribute('aLevel', 'float'))
    .mul(shape)
    .mul(n)
    .mul(WEATHER.mistGain * 2.2);
  const mesh = quadMesh(batch, mat, 'lamp-halos');
  mesh.renderOrder = 3;
  return {
    mesh,
    update(levels) {
      for (let i = 0; i < picks.length; i++) batch.set('aLevel', i, levels[picks[i] ?? 0] ?? 1);
      batch.touch('aLevel');
    },
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
