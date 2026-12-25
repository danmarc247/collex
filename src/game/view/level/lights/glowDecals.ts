/**
 * Fake light for every fixture, real or not: glow pools on the floor and neon reflection
 * streaks on wet ground.
 *
 * - Pools: an additive soft disc under each light, coloured and flickering with it, brighter on
 *   puddles. Lights that currently hold a real PointLight keep only part of their pool.
 * - Streaks: the classic wet-street reflection. Each light is mirrored below the floor; the quad
 *   sits where that mirror image is seen from the camera and stretches toward the viewer,
 *   rippling with the rain. It only shows where the puddle mask says there is water.
 * Both are one draw call each (QuadBatch), with per-light level written every frame.
 */
import {
  attribute,
  cameraPosition,
  float,
  mix,
  mx_noise_float,
  normalize,
  positionWorld,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { puddleMask, softDisc } from '../../../../engine/fx';
import { createAdditiveMaterial } from '../../../../engine/materials';
import type { Level } from '../../../../sim/level';
import { sampleFloorMask } from '../floor/floorMask';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { GLOW, WATER } from '../tuning';
import type { LevelUniforms } from '../uniforms';

export interface GlowPart {
  readonly meshes: THREE.Mesh[];
  /** levels: flicker per light; real: real-light weight per light. */
  update(levels: Float32Array, real: Float32Array): void;
  dispose(): void;
}

const shapeFor = () => ({ frequency: WATER.puddleFrequency, rim: WATER.puddleRim });

export function createGlowDecals(
  level: Level,
  mask: THREE.DataTexture,
  u: LevelUniforms,
  streaks: boolean,
): GlowPart {
  const n = level.lights.length;
  const meshes: THREE.Mesh[] = [];
  const mats: THREE.Material[] = [];
  const batches: QuadBatch[] = [];
  if (n === 0) return { meshes, update() {}, dispose() {} };

  const defs = [
    { name: 'aLight', size: 4 as const },
    { name: 'aTint', size: 3 as const },
    { name: 'aLevel', size: 1 as const, dynamic: true },
  ];
  const fill = (b: QuadBatch) => {
    const c = new THREE.Color();
    level.lights.forEach((l, i) => {
      c.setHex(l.color);
      const k = Math.min(3, l.intensity);
      b.set('aLight', i, l.x, l.y, l.z, l.radius);
      b.set('aTint', i, c.r * k, c.g * k, c.b * k);
      b.set('aLevel', i, 1);
    });
  };

  const corner = cornerAttr();
  const light = attribute('aLight', 'vec4');
  const tint = attribute('aTint', 'vec3');
  const lvl = attribute('aLevel', 'float');
  const floorAt = () => sampleFloorMask(mask, level, positionWorld.xz);
  // 2D raymarched wall occlusion along the floor mask: blocks light from bleeding into adjacent rooms.
  const wallVis = () => {
    const lpos = vec2(light.x, light.z);
    const wpos = positionWorld.xz;
    const v1 = sampleFloorMask(mask, level, mix(lpos, wpos, 0.28)).r;
    const v2 = sampleFloorMask(mask, level, mix(lpos, wpos, 0.55)).r;
    const v3 = sampleFloorMask(mask, level, mix(lpos, wpos, 0.8)).r;
    return smoothstep(0.15, 0.65, v1.mul(v2).mul(v3));
  };
  const wetAt = () => {
    const m = floorAt();
    return puddleMask(positionWorld.xz, m.g.mul(1.4).sub(0.6), shapeFor()).mul(m.r);
  };

  // Pools.
  const pools = new QuadBatch(n, defs);
  fill(pools);
  const poolMat = createAdditiveMaterial('glow-pools');
  const r = light.w.mul(GLOW.poolScale);
  poolMat.positionNode = vec3(
    light.x.add(corner.x.mul(r).mul(2)),
    0.025,
    light.z.add(corner.y.sub(0.5).mul(r).mul(2)),
  );
  const poolUv = vec2(corner.x.add(0.5), corner.y);
  const poolFloor = floorAt();
  const poolWet = wetAt();
  poolMat.colorNode = tint
    .mul(lvl)
    .mul(softDisc(poolUv, 2.6))
    .mul(poolFloor.r)
    .mul(wallVis())
    .mul(poolWet.mul(1.2).add(0.6))
    .mul(GLOW.poolGain);
  meshes.push(quadMesh(pools, poolMat, 'glow-pools'));
  mats.push(poolMat);
  batches.push(pools);

  // Reflection streaks.
  if (streaks) {
    const sb = new QuadBatch(n, defs);
    fill(sb);
    const mat = createAdditiveMaterial('glow-streaks');
    const C = cameraPosition;
    const ly = light.y.max(0.2);
    const t = C.y.div(C.y.add(ly));
    const P = vec2(C.x.add(light.x.sub(C.x).mul(t)), C.z.add(light.z.sub(C.z).mul(t)));
    const dir = normalize(vec2(C.x, C.z).sub(P).add(vec2(1e-4, 0)));
    const perp = vec2(dir.y.negate(), dir.x);
    const len = float(GLOW.streakLength).mul(ly.mul(0.25).add(0.4));
    const across = corner.x.mul(GLOW.streakWidth).mul(ly.mul(0.15).add(0.7));
    const along = corner.y.mul(len).sub(len.mul(0.22));
    const xz = P.add(perp.mul(across)).add(dir.mul(along));
    mat.positionNode = vec3(xz.x, 0.03, xz.y);
    const wob = mx_noise_float(vec3(positionWorld.x.mul(2.5), positionWorld.z.mul(2.5), u.time.mul(1.7)))
      .mul(0.35)
      .mul(float(1).sub(u.waterStill));
    const ax = corner.x.mul(2).add(wob).abs();
    const shapeAcross = float(1).sub(ax).max(0).pow(2.2);
    const shapeAlong = smoothstep(0.0, 0.18, corner.y).mul(smoothstep(1.0, 0.25, corner.y));
    mat.colorNode = tint.mul(lvl).mul(shapeAcross).mul(shapeAlong).mul(wetAt()).mul(GLOW.streakGain);
    meshes.push(quadMesh(sb, mat, 'glow-streaks'));
    mats.push(mat);
    batches.push(sb);
  }

  const poolCache = new Float32Array(n).fill(Number.NaN);
  const streakCache = streaks ? new Float32Array(n).fill(Number.NaN) : null;

  return {
    meshes,
    update(levels, real) {
      const p = pools;
      let poolDirty = false;
      for (let i = 0; i < n; i++) {
        const w = real[i] ?? 0;
        const under = 1 - w * (1 - GLOW.poolUnderReal);
        const next = Math.fround((levels[i] ?? 1) * under);
        if (poolCache[i] !== next) {
          poolCache[i] = next;
          p.set('aLevel', i, next);
          poolDirty = true;
        }
      }
      if (poolDirty) p.touch('aLevel');
      const s = batches[1];
      if (s && streakCache) {
        let streakDirty = false;
        for (let i = 0; i < n; i++) {
          const next = levels[i] ?? 1;
          if (streakCache[i] !== next) {
            streakCache[i] = next;
            s.set('aLevel', i, next);
            streakDirty = true;
          }
        }
        if (streakDirty) s.touch('aLevel');
      }
    },
    dispose() {
      for (const b of batches) b.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
