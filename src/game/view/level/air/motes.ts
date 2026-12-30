/**
 * Dust motes and sparkles drifting in the light cones of fixtures.
 *
 * Each mote belongs to a light: it wanders on a slow noisy orbit inside the light's reach,
 * sinking and rising, glinting now and then, coloured by its light and brighter close to it.
 * Driven by `airTime` (frozen with reduced motion). One draw call.
 */
import { attribute, float, fract, length, mix, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { softDisc, sphericalBillboard } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import type { Level } from '../../../../sim/level';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { viewRng } from '../rng';
import { WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { MOTE_KINDS, pickLights } from './lightPicks';
import { type AirPart, NO_AIR } from './shafts';

export function createMotes(level: Level, count: number, u: LevelUniforms): AirPart {
  const picks = pickLights(level, MOTE_KINDS);
  if (picks.length === 0 || count <= 0) return NO_AIR;
  const batch = new QuadBatch(count, [
    { name: 'aAnchor', size: 4 },
    { name: 'aTint', size: 3 },
    { name: 'aSeed', size: 4 },
  ]);
  const rng = viewRng(level.seed ^ 0x0d057);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const l = level.lights[picks[i % picks.length] ?? 0];
    if (!l) continue;
    c.setHex(l.color);
    batch.set('aAnchor', i, l.x, Math.max(0.6, l.y), l.z, Math.min(3, l.radius * 0.45));
    batch.set('aTint', i, c.r, c.g, c.b);
    batch.set('aSeed', i, rng(), rng(), rng(), rng());
  }
  const a = attribute('aAnchor', 'vec4');
  const s = attribute('aSeed', 'vec4');
  const t = u.airTime;
  const ang = s.x.mul(6.283).add(t.mul(s.w.mul(0.25).add(0.08)));
  const rad = a.w.mul(s.y.sqrt());
  const ox = sin(ang)
    .mul(rad)
    .add(sin(t.mul(0.7).add(s.z.mul(20))).mul(0.15));
  const oz = sin(ang.add(1.5708)).mul(rad);
  const y = a.y.mul(fract(s.z.add(t.mul(0.02).mul(s.w.add(0.5))))).add(0.15);
  const centre = vec3(a.x.add(ox), y, a.z.add(oz));
  // A small fraction of the existing motes follow short ballistic arcs at live fixtures.
  const hot = step(0.77, s.w);
  const phase = fract(u.lightTime.mul(0.25).add(s.z.mul(0.055)).add(a.x.mul(0.12))).mul(4);
  const arc = hot.mul(step(0.001, u.lightTime)).mul(smoothstep(0.22, 0.6, phase).oneMinus());
  const flight = vec3(
    a.x.add(s.x.sub(0.5).mul(phase).mul(3)),
    a.y.add(phase.mul(s.y.mul(2))).sub(phase.mul(phase).mul(5)),
    a.z.add(s.z.sub(0.5).mul(phase).mul(3)),
  );
  const mat = createAdditiveMaterial('dust-motes');
  mat.positionNode = sphericalBillboard(
    mix(centre, flight, step(0.001, arc)),
    vec2(cornerAttr().x, cornerAttr().y.sub(0.5).mul(arc.mul(1.7).add(1))),
    float(0.05),
  );
  const near = smoothstep(float(0), a.w.mul(1.2), length(vec2(ox, oz))).oneMinus();
  const glint = sin(t.mul(2.3).add(s.x.mul(40)))
    .mul(0.5)
    .add(0.5)
    .pow(6)
    .mul(2)
    .add(0.35);
  const shape = softDisc(vec2(cornerAttr().x.add(0.5), cornerAttr().y), 2);
  const dust = attribute('aTint', 'vec3').mul(near).mul(glint).mul(WEATHER.moteGain);
  mat.colorNode = mix(dust, vec3(3.1, 1.3, 0.42), arc).mul(shape);
  const mesh = quadMesh(batch, mat, 'dust-motes');
  return {
    mesh,
    update() {},
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
