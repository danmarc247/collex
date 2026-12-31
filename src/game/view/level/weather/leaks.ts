import { attribute, float, fract, length, mix, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { axisBillboard } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import type { LevelUniforms } from '../uniforms';
import type { FaultPlace } from './faultPlaces';
import type { WeatherPart } from './rain';

/** One bead and its expanding reflection share a clock and a draw. Water falls at 9.81 m/s². */
export function createLeaks(places: readonly FaultPlace[], u: LevelUniforms): WeatherPart | null {
  const pipes = places.flatMap((p) => (p.pipe ? [p.pipe] : [])).slice(0, 7);
  if (!pipes.length) return null;
  const batch = new QuadBatch(pipes.length * 2, [
    { name: 'aPipe', size: 4 },
    { name: 'aRipple', size: 1 },
  ]);
  pipes.forEach(({ x, z, height }, i) => {
    for (const k of [0, 1]) {
      batch.set('aPipe', i * 2 + k, x, height, z, i * 0.618);
      batch.set('aRipple', i * 2 + k, k);
    }
  });
  const a = attribute('aPipe', 'vec4'),
    ring = attribute('aRipple', 'float');
  const period = fract(a.w).mul(1.37).add(1.7);
  const age = fract(u.airTime.div(period).add(a.w)).mul(period);
  const fall = a.y.sub(0.022).div(4.905).sqrt();
  const hit = age.sub(fall);
  const q = cornerAttr();
  const centre = vec3(a.x, a.y.sub(age.mul(age).mul(4.905)).max(0.022), a.z);
  const bead = axisBillboard(centre, vec3(0, 1, 0), q, float(0.037), age.mul(0.19).add(0.027));
  const uv = vec2(q.x, q.y.sub(0.5));
  const circle = vec3(a.x.add(uv.x.mul(0.4)), 0.022, a.z.add(uv.y.mul(0.4)));
  const mat = createAdditiveMaterial('condensation');
  mat.positionNode = mix(bead, circle, ring);
  const radius = length(uv);
  const crest = smoothstep(0.01, 0.065, radius.sub(hit.mul(0.92)).abs()).oneMinus();
  const ripple = crest.mul(step(0, hit)).mul(smoothstep(0.08, 0.51, hit).oneMinus());
  const glint = smoothstep(0.08, 0.49, radius).oneMinus().mul(step(hit, 0)).mul(1.8);
  mat.colorNode = vec3(0.29, 0.49, 0.59)
    .mul(mix(glint, ripple, ring))
    .mul(step(0.001, u.airTime));
  return {
    mesh: quadMesh(batch, mat, 'condensation'),
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
