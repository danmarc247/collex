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
  max,
  mix,
  mx_noise_float,
  normalize,
  positionWorld,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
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
  /** levels: flicker per light; real: real-light weight per light; frustum/cameraPos cull off-screen decals. */
  update(levels: Float32Array, real: Float32Array, frustum?: THREE.Frustum, cameraPos?: THREE.Vector3): void;
  dispose(): void;
}

const shapeFor = () => ({ frequency: WATER.puddleFrequency, rim: WATER.puddleRim });

function isTestSearch(): boolean {
  const search = typeof globalThis !== 'undefined' ? globalThis.location?.search : '';
  return typeof search === 'string' && new URLSearchParams(search).get('test') === '1';
}

function flushQuadAttr(batch: QuadBatch, name: string, quads: number): void {
  const attr = batch.geometry.getAttribute(name) as THREE.BufferAttribute | undefined;
  if (!attr) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, quads * 4 * attr.itemSize);
  attr.needsUpdate = true;
}

/** Turns the added light into a veil of its hue that lies on a white floor. */
function tintFloor(material: THREE.MeshBasicNodeMaterial, tint: Node<'vec3'>, strength: number): void {
  const light = material.colorNode as Node<'vec3'>;
  const peak = max(tint.r, max(tint.g, tint.b)).max(1e-4);
  material.blending = THREE.NormalBlending;
  material.colorNode = tint.div(peak);
  material.opacityNode = max(light.r, max(light.g, light.b)).div(peak).mul(strength).clamp(0, 0.45);
}

export function createGlowDecals(
  level: Level,
  mask: THREE.DataTexture,
  u: LevelUniforms,
  streaks: boolean,
  testMode = isTestSearch(),
  /** White floors: light cannot brighten them, so it tints them in its hue. */
  pale = false,
): GlowPart {
  const n = level.lights.length;
  const meshes: THREE.Mesh[] = [];
  const mats: THREE.Material[] = [];
  const batches: QuadBatch[] = [];
  if (n === 0) return { meshes, update() {}, dispose() {} };

  const defs = [
    { name: 'aLight', size: 4 as const, dynamic: true },
    { name: 'aTint', size: 3 as const, dynamic: true },
    { name: 'aLevel', size: 1 as const, dynamic: true },
  ];
  const lightData = new Float32Array(n * 4);
  const tintData = new Float32Array(n * 3);
  const poolBounds: THREE.Sphere[] = new Array(n);
  const streakBaseLen = new Float32Array(n);
  const streakBaseRad = new Float32Array(n);
  {
    const c = new THREE.Color();
    level.lights.forEach((l, i) => {
      c.setHex(l.color);
      const k = Math.min(3, l.intensity);
      lightData[i * 4] = l.x;
      lightData[i * 4 + 1] = l.y;
      lightData[i * 4 + 2] = l.z;
      lightData[i * 4 + 3] = l.radius;
      tintData[i * 3] = c.r * k;
      tintData[i * 3 + 1] = c.g * k;
      tintData[i * 3 + 2] = c.b * k;
      poolBounds[i] = new THREE.Sphere(
        new THREE.Vector3(l.x, 0.025, l.z),
        l.radius * GLOW.poolScale * Math.SQRT2 + 0.5,
      );
      const ly = Math.max(0.2, l.y);
      const len = GLOW.streakLength * (ly * 0.25 + 0.4);
      const halfWidth = GLOW.streakWidth * 0.5 * (ly * 0.15 + 0.7);
      streakBaseLen[i] = len;
      streakBaseRad[i] = Math.hypot(len * 0.52, halfWidth) + 0.5;
    });
  }
  const writeLight = (b: QuadBatch, slot: number, idx: number) => {
    const lo = idx * 4;
    const to = idx * 3;
    b.set(
      'aLight',
      slot,
      lightData[lo] as number,
      lightData[lo + 1] as number,
      lightData[lo + 2] as number,
      lightData[lo + 3] as number,
    );
    b.set('aTint', slot, tintData[to] as number, tintData[to + 1] as number, tintData[to + 2] as number);
  };
  const fill = (b: QuadBatch) => {
    for (let i = 0; i < n; i++) {
      writeLight(b, i, i);
      b.set('aLevel', i, 1);
    }
  };

  const corner = cornerAttr();
  const light = attribute('aLight', 'vec4');
  const tint = attribute<'vec3'>('aTint', 'vec3');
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
  // Live play samples pre-baked puddle factor from floorMask.B (0 mx_noise_float calls per decal pixel);
  // ?test=1 keeps legacy runtime puddleMask for bit-identical golden screenshots.
  const wetAt = (m = floorAt()) =>
    testMode ? puddleMask(positionWorld.xz, m.g.mul(1.4).sub(0.6), shapeFor()).mul(m.r) : m.b.mul(m.r);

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
  const poolWet = wetAt(poolFloor);
  poolMat.colorNode = tint
    .mul(lvl)
    .mul(softDisc(poolUv, 2.6))
    .mul(poolFloor.r)
    .mul(wallVis())
    .mul(poolWet.mul(1.2).add(0.6))
    .mul(GLOW.poolGain);
  if (pale) tintFloor(poolMat, tint, 2.2);
  const poolMesh = quadMesh(pools, poolMat, 'glow-pools');
  meshes.push(poolMesh);
  mats.push(poolMat);
  batches.push(pools);

  // Reflection streaks.
  let streakMesh: THREE.Mesh | null = null;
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
    // A lamp mirrored in a damp, rough floor: a soft column that is brightest near the lamp, fades towards the
    // viewer and is broken by fine ripples lying across it. Its outline never bends, so it cannot look like a bolt.
    const side = positionWorld.xz.sub(P).dot(perp);
    const down = positionWorld.xz.sub(P).dot(dir);
    const drift = u.time.mul(0.35).mul(float(1).sub(u.waterStill));
    const ripple = mx_noise_float(vec3(side.mul(2.6), down.mul(4.6), drift));
    const broken = smoothstep(-0.6, 0.5, ripple).mul(0.35).add(0.65);
    const shapeAcross = smoothstep(0, 1, float(1).sub(corner.x.mul(2).abs())).pow(1.5);
    const shapeAlong = smoothstep(0, 0.2, corner.y)
      .mul(smoothstep(0.15, 1, corner.y).oneMinus().pow(1.6))
      .mul(broken);
    mat.colorNode = tint.mul(lvl).mul(shapeAcross).mul(shapeAlong).mul(wetAt()).mul(GLOW.streakGain);
    if (pale) tintFloor(mat, tint, 0.17);
    streakMesh = quadMesh(sb, mat, 'glow-streaks');
    meshes.push(streakMesh);
    mats.push(mat);
    batches.push(sb);
  }

  // A real light brightens a dark floor by itself. A white floor only takes on its hue through the veil.
  const underReal = pale ? 1 : GLOW.poolUnderReal;
  const poolSlots = Int32Array.from({ length: n }, (_, i) => i);
  const poolCache = new Float32Array(n).fill(Number.NaN);
  const streakSlots = streaks ? Int32Array.from({ length: n }, (_, i) => i) : null;
  const streakCache = streaks ? new Float32Array(n).fill(Number.NaN) : null;
  const streakSphere = new THREE.Sphere();

  return {
    meshes,
    update(levels, real, frustum, cameraPos) {
      let poolCount = 0;
      let poolSlotsDirty = false;
      let poolLevelDirty = false;
      for (let i = 0; i < n; i++) {
        if (frustum) {
          const bound = poolBounds[i];
          if (bound && !frustum.intersectsSphere(bound)) continue;
        }
        if (poolSlots[poolCount] !== i) {
          poolSlots[poolCount] = i;
          writeLight(pools, poolCount, i);
          poolSlotsDirty = true;
        }
        const w = real[i] ?? 0;
        const under = 1 - w * (1 - underReal);
        const next = Math.fround((levels[i] ?? 1) * under);
        if (poolCache[poolCount] !== next) {
          poolCache[poolCount] = next;
          pools.set('aLevel', poolCount, next);
          poolLevelDirty = true;
        }
        poolCount++;
      }
      pools.geometry.setDrawRange(0, poolCount * 6);
      if (poolCount > 0) {
        if (poolSlotsDirty) {
          flushQuadAttr(pools, 'aLight', poolCount);
          flushQuadAttr(pools, 'aTint', poolCount);
        }
        if (poolLevelDirty) flushQuadAttr(pools, 'aLevel', poolCount);
      }

      const s = batches[1];
      if (s && streakMesh && streakSlots && streakCache) {
        let streakCount = 0;
        let streakSlotsDirty = false;
        let streakLevelDirty = false;
        const cx = cameraPos?.x ?? 0;
        const cy = cameraPos?.y ?? 0;
        const cz = cameraPos?.z ?? 0;
        for (let i = 0; i < n; i++) {
          if (frustum) {
            const lx = lightData[i * 4] as number;
            const ly = Math.max(0.2, lightData[i * 4 + 1] as number);
            const lz = lightData[i * 4 + 2] as number;
            const len = streakBaseLen[i] as number;
            if (cameraPos) {
              const t = cy / (cy + ly);
              const px = cx + (lx - cx) * t;
              const pz = cz + (lz - cz) * t;
              const dx = cx - px;
              const dz = cz - pz;
              const invD = 1 / (Math.hypot(dx, dz) || 1);
              // Midpoint of corner.y in [0, 1] with along = y * len - 0.22 * len is 0.28 * len.
              const mid = 0.28 * len;
              streakSphere.center.set(px + dx * invD * mid, 0.03, pz + dz * invD * mid);
              streakSphere.radius = streakBaseRad[i] as number;
            } else {
              streakSphere.center.set(lx, 0.03, lz);
              streakSphere.radius = len + 8;
            }
            if (!frustum.intersectsSphere(streakSphere)) continue;
          }
          if (streakSlots[streakCount] !== i) {
            streakSlots[streakCount] = i;
            writeLight(s, streakCount, i);
            streakSlotsDirty = true;
          }
          const next = levels[i] ?? 1;
          if (streakCache[streakCount] !== next) {
            streakCache[streakCount] = next;
            s.set('aLevel', streakCount, next);
            streakLevelDirty = true;
          }
          streakCount++;
        }
        s.geometry.setDrawRange(0, streakCount * 6);
        if (streakCount > 0) {
          if (streakSlotsDirty) {
            flushQuadAttr(s, 'aLight', streakCount);
            flushQuadAttr(s, 'aTint', streakCount);
          }
          if (streakLevelDirty) flushQuadAttr(s, 'aLevel', streakCount);
        }
      }
    },
    dispose() {
      for (const b of batches) b.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
