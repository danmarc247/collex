/**
 * Sparks from broken fixtures: lamps that flicker 'dying' or 'strobe' spit short showers of
 * hot sparks now and then. Each spark flies a ballistic arc from its lamp, skids along the
 * floor, cools from white-hot to orange and dies. Velocity-aligned streaks, emissive well
 * above the bloom threshold. Driven by `airTime` (frozen with reduced motion). One draw call.
 */
import { attribute, clamp, float, fract, max, normalize, smoothstep, vec2, vec3 } from 'three/tsl';
import { axisBillboard } from '../../../../engine/fx/billboard';
import { createAdditiveMaterial } from '../../../../engine/materials/additive';
import type { Level } from '../../../../sim/level/schema';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { viewRng } from '../rng';
import { SPARKS } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { type AirPart, NO_AIR } from './shafts';

export function createSparks(level: Level, u: LevelUniforms): AirPart {
  const lamps: number[] = [];
  level.lights.forEach((l, i) => {
    if ((l.flicker === 'dying' || l.flicker === 'strobe') && l.kind !== 'barrel_fire') lamps.push(i);
  });
  const picks = lamps.slice(0, SPARKS.maxLamps);
  if (picks.length === 0) return NO_AIR;
  const count = picks.length * SPARKS.perLamp;
  const batch = new QuadBatch(count, [
    { name: 'aOrigin', size: 4 },
    { name: 'aVel', size: 4 },
    { name: 'aLife', size: 1 },
  ]);
  const rng = viewRng(level.seed ^ 0x5ba7c);
  let n = 0;
  for (const li of picks) {
    const l = level.lights[li];
    if (!l) continue;
    const period = SPARKS.periodMin + rng() * (SPARKS.periodMax - SPARKS.periodMin);
    const phase = rng();
    for (let k = 0; k < SPARKS.perLamp; k++) {
      const a = rng() * Math.PI * 2;
      const sp = SPARKS.speedMin + rng() * (SPARKS.speedMax - SPARKS.speedMin);
      const life = SPARKS.lifeMin + rng() * (SPARKS.lifeMax - SPARKS.lifeMin);
      // Origin: the lamp, phase and period of the burst (shared by the lamp's sparks).
      batch.set('aOrigin', n, l.x, Math.max(0.4, l.y - 0.1), l.z, phase);
      batch.set(
        'aVel',
        n,
        Math.cos(a) * sp,
        SPARKS.upMin + rng() * SPARKS.upSpread,
        Math.sin(a) * sp,
        period,
      );
      batch.set('aLife', n, life);
      n++;
    }
  }
  const o = attribute('aOrigin', 'vec4');
  const v = attribute('aVel', 'vec4');
  const period = v.w;
  const life = attribute('aLife', 'float');
  const t = u.airTime;
  const age = fract(t.div(period).add(o.w)).mul(period);
  // Ballistic arc, then sliding on the floor with friction.
  const g = float(-SPARKS.gravity);
  const yRaw = o.y.add(v.y.mul(age)).add(g.mul(0.5).mul(age).mul(age));
  const y = max(yRaw, float(0.02));
  const slow = clamp(float(1).sub(age.mul(SPARKS.friction)), 0.15, 1);
  const pos = vec3(o.x.add(v.x.mul(age).mul(slow)), y, o.z.add(v.z.mul(age).mul(slow)));
  const vy = v.y.add(g.mul(age));
  const onFloor = smoothstep(0.06, 0.02, yRaw);
  const dir = normalize(vec3(v.x, vy.mul(float(1).sub(onFloor)), v.z).add(vec3(0, 0.0001, 0)));
  const speed = vec3(v.x, vy, v.z).length();
  const len = speed.mul(SPARKS.streak).add(0.02);
  const corner = cornerAttr();
  const mat = createAdditiveMaterial('sparks');
  mat.positionNode = axisBillboard(pos, dir, vec2(corner.x, corner.y.sub(1)), float(SPARKS.width), len);
  const alive = smoothstep(life, life.mul(0.6), age).mul(smoothstep(0, 0.03, age));
  const cool = clamp(age.div(life), 0, 1);
  const hot = vec3(1, 0.92, 0.75)
    .mul(cool.oneMinus())
    .add(vec3(1, 0.45, 0.12).mul(cool));
  const across = float(1).sub(corner.x.abs().mul(2)).clamp(0, 1);
  const tail = corner.y;
  mat.colorNode = hot.mul(alive).mul(across).mul(tail).mul(SPARKS.gain);
  const mesh = quadMesh(batch, mat, 'sparks');
  return {
    mesh,
    update() {},
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
