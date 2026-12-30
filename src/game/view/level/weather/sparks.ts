/**
 * Sparks: now and then a broken pipe or cable sprays a handful of glowing grains that fall to the floor and
 * go out. Position is a pure function of seed and time. Hidden with reduced motion or *Reduce flashing*
 * (`lightTime` is 0). One draw call, no light source.
 */
import {
  attribute,
  cos,
  float,
  floor,
  fract,
  normalize,
  sin,
  smoothstep,
  step,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { axisBillboard } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import type { LevelUniforms } from '../uniforms';
import type { FaultPlace } from './faultPlaces';
import { FAULTS, sparkThrows } from './faults';
import type { WeatherPart } from './rain';

export function createSparks(
  places: readonly FaultPlace[],
  u: LevelUniforms,
  color: number,
  seed: number,
): WeatherPart {
  const per = FAULTS.sparksPerPlace;
  const batch = new QuadBatch(places.length * per, [
    { name: 'aPlace', size: 4 },
    { name: 'aSeed', size: 4 },
    { name: 'aHeight', size: 1 },
  ]);
  sparkThrows(places.length, seed).forEach(({ own, grains }, i) => {
    const p = places[i] as FaultPlace;
    for (let k = 0; k < per; k++) {
      batch.set('aPlace', i * per + k, p.x, p.z, p.yaw, own);
      const [a = 0, b = 0, c = 0, d = 0] = grains.slice(k * 4, k * 4 + 4);
      batch.set('aSeed', i * per + k, a, b, c, d);
      batch.set('aHeight', i * per + k, p.height);
    }
  });
  const a = attribute('aPlace', 'vec4');
  const corner = cornerAttr();
  const t = u.lightTime;
  const every = a.w.mul(FAULTS.showerSpread).add(FAULTS.showerEvery);
  const turn = t.div(every).add(a.w);
  // Another throw at every shower.
  const s = fract(attribute('aSeed', 'vec4').add(vec4(0.618, 0.414, 0.732, 0.236).mul(floor(turn))));
  const age = fract(turn).mul(every).sub(s.x.mul(0.3));
  const life = s.y.mul(0.5).add(0.5).mul(FAULTS.sparkLife);
  const flown = age.max(0);

  const out = vec3(sin(a.z), 0, cos(a.z));
  const along = vec3(cos(a.z), 0, sin(a.z).negate());
  const speed = out
    .mul(s.z.mul(1.6).add(0.4))
    .add(along.mul(s.w.sub(0.5).mul(2.4)))
    .add(vec3(0, s.y.mul(1.9).add(0.2), 0));
  const drop = vec3(0, FAULTS.sparkFall, 0);
  const centre = vec3(a.x, attribute('aHeight', 'float'), a.y)
    .add(out.mul(0.2))
    .add(speed.mul(flown))
    .sub(drop.mul(flown.mul(flown).mul(0.5)));
  const axis = normalize(speed.sub(drop.mul(flown)));
  const mat = createAdditiveMaterial('sparks');
  mat.positionNode = axisBillboard(centre, axis, corner, float(FAULTS.sparkWidth), float(FAULTS.sparkLength));
  const lit = varying(
    step(0, age)
      .mul(age.div(life).oneMinus().max(0))
      .mul(smoothstep(0, 0.12, centre.y))
      .mul(step(0.001, t)),
  );
  const core = corner.x.mul(2).abs().oneMinus();
  const c = new THREE.Color(color);
  mat.colorNode = vec3(c.r, c.g, c.b).mul(core).mul(corner.y).mul(lit).mul(FAULTS.sparkGain);
  const mesh = quadMesh(batch, mat, 'sparks');
  mesh.renderOrder = 3;
  return {
    mesh,
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
