/**
 * Short circuits: a kinked discharge jumps along the wall at a broken pipe, with a soft halo, and fades.
 * Its shape is new each time and holds still while it fades, so it never strobes. Hidden with reduced motion
 * or *Reduce flashing* (`lightTime` is 0). One draw call, no light source.
 */
import {
  attribute,
  cos,
  float,
  floor,
  fract,
  length,
  mix,
  mod,
  normalize,
  sin,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { axisBillboard, hash22, softDisc, sphericalBillboard } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import type { LevelUniforms } from '../uniforms';
import { type FaultPlace, turnsOf } from './faultPlaces';
import { FAULTS } from './faults';
import type { WeatherPart } from './rain';

export function createArcs(places: readonly FaultPlace[], u: LevelUniforms, color: number): WeatherPart {
  const per = FAULTS.segments + 1;
  const batch = new QuadBatch(places.length * per, [
    { name: 'aPlace', size: 4 },
    { name: 'aPart', size: 3 },
  ]);
  places.forEach((p, i) => {
    for (let k = 0; k < per; k++) {
      batch.set('aPlace', i * per + k, p.x, p.z, p.yaw, p.turn);
      batch.set('aPart', i * per + k, k / FAULTS.segments, k === FAULTS.segments ? 1 : 0, p.height);
    }
  });
  const a = attribute('aPlace', 'vec4');
  const part = attribute('aPart', 'vec3');
  const corner = cornerAttr();
  const t = u.lightTime;
  const slot = floor(t.div(FAULTS.slot));
  const age = fract(t.div(FAULTS.slot)).mul(FAULTS.slot);
  const mine = step(
    0.5,
    mod(slot, float(turnsOf(places)))
      .sub(a.w)
      .abs(),
  ).oneMinus();
  const fade = age.div(FAULTS.decay).oneMinus().max(0);
  const level = mine.mul(age.div(FAULTS.rise).min(1)).mul(fade.mul(fade)).mul(step(0.001, t));

  const out = vec3(sin(a.z), 0, cos(a.z));
  const along = vec3(cos(a.z), 0, sin(a.z).negate());
  const foot = vec3(a.x, part.z, a.y).add(out.mul(0.3));
  const strike = mod(slot, float(512));
  const chance = (k: typeof part.x) => hash22(vec2(k.mul(91.7).add(a.x.mul(13.1)), strike)).sub(0.5);
  const pointAt = (k: typeof part.x) => {
    // A few large bends, with small jags on every segment.
    const bend = k.mul(FAULTS.bends);
    const wide = mix(chance(floor(bend)), chance(floor(bend).add(1)), fract(bend));
    const r = wide.add(chance(k.add(7)).mul(FAULTS.jag));
    const loose = sin(k.mul(Math.PI)).mul(FAULTS.kink);
    return foot
      .add(along.mul(k.sub(0.5).mul(FAULTS.span)))
      .add(out.mul(r.x.mul(loose)))
      .add(vec3(0, r.y.mul(2).mul(loose).sub(k.mul(0.5)), 0));
  };
  const from = pointAt(part.x);
  const reach = pointAt(part.x.add(1 / FAULTS.segments)).sub(from);
  // Thick in the middle, a hair at both ends.
  const thick = sin(part.x.mul(Math.PI)).mul(0.75).add(0.25).mul(FAULTS.width);
  const bolt = axisBillboard(from, normalize(reach), corner, thick, length(reach));
  const halo = sphericalBillboard(
    foot.sub(vec3(0, 0.25, 0)),
    vec2(corner.x, corner.y.sub(0.5)),
    float(FAULTS.haloSize),
  );
  const isHalo = part.y;
  const mat = createAdditiveMaterial('arcs');
  mat.positionNode = mix(bolt, halo, isHalo);
  const core = corner.x.mul(2).abs().oneMinus();
  const shape = mix(
    core.mul(core).mul(FAULTS.arcGain),
    softDisc(vec2(corner.x.add(0.5), corner.y), 2).mul(FAULTS.haloGain),
    varying(isHalo),
  );
  const c = new THREE.Color(color);
  mat.colorNode = vec3(c.r, c.g, c.b).mul(shape).mul(varying(level));
  const mesh = quadMesh(batch, mat, 'arcs');
  mesh.renderOrder = 3;
  return {
    mesh,
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
