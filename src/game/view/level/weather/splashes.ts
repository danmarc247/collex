/**
 * Splashes: short-lived rings where drops hit the floor near the focus.
 *
 * Each quad lives through repeating cycles; every cycle it jumps to a new hashed position near
 * the focus and draws one expanding ring plus a bright centre dot. Masked by the floor mask
 * (no splashes over the void) and stronger on wet surfaces. One draw call.
 */
import { attribute, float, floor, fract, length, smoothstep, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { hash22 } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import type { Level } from '../../../../sim/level';
import { sampleFloorMask } from '../floor/floorMask';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { viewRng } from '../rng';
import { WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { type WeatherPart, worldTile } from './rain';

export function createSplashes(
  count: number,
  level: Pick<Level, 'w' | 'h'>,
  mask: THREE.DataTexture,
  u: LevelUniforms,
  seed: number,
): WeatherPart {
  const batch = new QuadBatch(count, [{ name: 'aSeed', size: 4 }]);
  const rng = viewRng(seed ^ 0x51a5);
  for (let i = 0; i < count; i++) batch.set('aSeed', i, rng() * 97, rng() * 89, rng(), rng());
  const s = attribute('aSeed', 'vec4');
  const corner = cornerAttr();
  const c = u.time
    .mul(WEATHER.splashRate * 0.6)
    .mul(s.w.mul(0.6).add(0.7))
    .add(s.z);
  const cycle = floor(c);
  const ph = fract(c);
  const h = hash22(vec2(s.x, s.y).add(cycle.mul(1.618)));
  const R = WEATHER.splashRadius;
  const impact = worldTile(h.sub(0.5).mul(2 * R), vec2(u.focus.x, u.focus.z), R);
  const px = impact.x;
  const pz = impact.y;
  const size = s.w.mul(0.48).add(0.72).mul(WEATHER.splashSize);
  const mat = createAdditiveMaterial('splashes');
  mat.positionNode = vec3(px.add(corner.x.mul(size)), 0.035, pz.add(corner.y.sub(0.5).mul(size)));
  const d = length(vec2(corner.x, corner.y.sub(0.5)).mul(2));
  const ring = smoothstep(0.0, 0.12, d.sub(ph).abs()).oneMinus().mul(ph.oneMinus().pow(2));
  const dot = smoothstep(0.0, 0.25, d)
    .oneMinus()
    .mul(smoothstep(0.0, 0.25, ph).oneMinus());
  const m = sampleFloorMask(mask, level, vec2(px, pz));
  const near = smoothstep(R * 0.5, R, length(vec2(px, pz).sub(vec2(u.focus.x, u.focus.z)))).oneMinus();
  const col = new THREE.Color(WEATHER.rainColor);
  mat.colorNode = vec3(col.r, col.g, col.b)
    .mul(ring.add(dot.mul(0.8)))
    .mul(m.r)
    .mul(m.g.mul(0.7).add(0.3))
    .mul(near)
    .mul(WEATHER.splashGain)
    .mul(float(1).sub(u.waterStill));
  const mesh = quadMesh(batch, mat, 'splashes');
  return {
    mesh,
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
