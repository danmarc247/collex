/**
 * Rain: thin additive streaks falling through a box around the focus.
 *
 * Each streak has a seed; its position is a pure function of seed, time, wind and focus, wrapped
 * inside the box (world-anchored, so walking does not drag the rain along). Streaks are upright
 * billboards slanted along their velocity, fading with distance and height. One draw call.
 */
import {
  attribute,
  cameraPosition,
  float,
  floor,
  fract,
  length,
  normalize,
  smoothstep,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { axisBillboard, type Vec2Node } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { viewRng } from '../rng';
import { WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';

export interface WeatherPart {
  readonly mesh: THREE.Mesh;
  dispose(): void;
}

// Choose the closest copy of a fixed world point. The wrap seam is outside the visible disc.
export function worldTile(point: Vec2Node, focus: Vec2Node, radius: number) {
  const span = 2 * radius;
  return point.add(floor(focus.sub(point).div(span).add(0.5)).mul(span));
}

export function createRain(count: number, u: LevelUniforms, seed: number): WeatherPart {
  const batch = new QuadBatch(count, [{ name: 'aSeed', size: 4 }]);
  const rng = viewRng(seed ^ 0x5a17);
  for (let i = 0; i < count; i++) batch.set('aSeed', i, rng(), rng(), rng(), rng());

  const s = attribute('aSeed', 'vec4');
  const corner = cornerAttr();
  const V = WEATHER.rainRadius * 2;
  const H = WEATHER.rainHeight;
  const speed = float(WEATHER.rainSpeed).mul(s.w.mul(0.3).add(0.85));
  const t = u.time;
  const age = s.z.add(t.mul(speed).div(H));
  const fall = fract(age);
  const y = float(H).mul(float(1).sub(fall)).add(0.05);
  const wind = vec2(WEATHER.wind.x, WEATHER.wind.z);
  const start = fract(vec2(s.x, s.y).add(vec2(0.618, 0.414).mul(floor(age))));
  const drift = wind.mul(fall.mul(H).div(speed));
  const point = worldTile(start.sub(0.5).mul(V).add(drift), vec2(u.focus.x, u.focus.z), WEATHER.rainRadius);
  const x = point.x;
  const z = point.y;
  const centre = vec3(x, y, z);
  const vel = vec3(wind.x, speed.negate(), wind.y);
  const axis = normalize(vel).negate();
  const mat = createAdditiveMaterial('rain');
  mat.positionNode = axisBillboard(
    centre,
    axis,
    corner,
    float(WEATHER.rainWidth * 2),
    float(WEATHER.rainLength).mul(s.w.mul(0.4).add(0.74)),
  );
  const dist = length(vec2(x, z).sub(vec2(u.focus.x, u.focus.z)));
  const fadeR = smoothstep(float(WEATHER.rainRadius * 0.55), float(WEATHER.rainRadius), dist).oneMinus();
  const fadeY = smoothstep(0.0, 0.6, y).mul(smoothstep(float(H * 0.7), float(H), y).oneMinus());
  const tail = corner.y.oneMinus().mul(0.8).add(0.2);
  const edge = float(1).sub(corner.x.mul(2).abs());
  const c = new THREE.Color(WEATHER.rainColor);
  // Streaks passing close to the lens would be huge smears: fade them out (per-vertex via varying).
  const nearCam = smoothstep(4.0, 10.0, length(cameraPosition.sub(centre)));
  const streakGain = varying(
    fadeR.mul(fadeY).mul(nearCam).mul(WEATHER.rainGain).mul(float(1).sub(u.waterStill)),
  );
  mat.colorNode = vec3(c.r, c.g, c.b).mul(streakGain).mul(tail).mul(edge);
  const mesh = quadMesh(batch, mat, 'rain');
  return {
    mesh,
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
