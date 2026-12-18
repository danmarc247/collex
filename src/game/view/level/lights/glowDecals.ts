/**
 * Fake light for every fixture, real or not: light footprints on the floor and neon reflection
 * streaks on wet ground.
 *
 * - Footprints: an additive decal under (or in front of) each light, shaped by its fixture: a
 *   long soft rectangle under a tube, a half-oval spilling in front of a sign or screen, a
 *   top-hat cone footprint under sodium and flood lamps, a small disc for emergency lamps and
 *   fires. Coloured and flickering with the light, broken up by floor grime, brighter on water.
 *   Lights that currently hold a real PointLight keep only part of their footprint.
 * - Streaks: the wet-street reflection. Each light is mirrored below the floor; the quad sits
 *   where that mirror image is seen from the camera and stretches toward the viewer, sliced
 *   into ripple bands by the rain. It only shows where the puddle mask says there is water.
 * Both are one draw call each (QuadBatch), with per-light level written every frame.
 */
import {
  attribute,
  cameraPosition,
  cos,
  float,
  fract,
  length,
  max,
  mix,
  normalize,
  positionWorld,
  sin,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { sampleNoise } from '../../../../engine/fx/noiseTexture';
import { puddleMask } from '../../../../engine/fx/wetness';
import { createAdditiveMaterial } from '../../../../engine/materials/additive';
import { type Level, type LevelLight, Tile } from '../../../../sim/level/schema';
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

/** Footprint of a light on the floor: centre offset, half extents, roundness, gain. */
export function footprint(
  l: LevelLight,
  level: Level,
): { ox: number; oz: number; sx: number; sz: number; round: number; gain: number; angle: number } {
  let a = (l.rot * Math.PI) / 2;
  // Wall-mounted lights throw their light toward the floor side, whatever their rotation says.
  const floorAt = (x: number, z: number) => {
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    return (
      cx >= 0 && cz >= 0 && cx < level.w && cz < level.h && level.tiles[cz * level.w + cx] === Tile.FLOOR
    );
  };
  if (l.kind === 'sign' || l.kind === 'crt') {
    const ahead = floorAt(l.x + Math.sin(a) * 1.2, l.z + Math.cos(a) * 1.2);
    const behind = floorAt(l.x - Math.sin(a) * 1.2, l.z - Math.cos(a) * 1.2);
    if (!ahead && behind) a += Math.PI;
  }
  const fx = Math.sin(a);
  const fz = Math.cos(a);
  const g = GLOW.kindGain[l.kind] ?? 0.1;
  switch (l.kind) {
    case 'tube':
      return { ox: 0, oz: 0, sx: 1.5, sz: 0.85, round: 0.6, gain: g, angle: a };
    case 'sign':
      return { ox: fx * 0.9, oz: fz * 0.9, sx: 1.25, sz: 0.95, round: 1, gain: g, angle: a };
    case 'crt':
      return { ox: fx * 0.7, oz: fz * 0.7, sx: 0.75, sz: 0.6, round: 1, gain: g, angle: a };
    case 'emergency':
      return { ox: 0, oz: 0, sx: 1.0, sz: 1.0, round: 1, gain: g, angle: a };
    case 'barrel_fire':
      return { ox: 0, oz: 0, sx: 1.8, sz: 1.8, round: 1, gain: g, angle: a };
    default: {
      const r = Math.min(l.radius * 0.42, l.y * 0.8);
      return { ox: 0, oz: 0, sx: r, sz: r, round: 1, gain: g, angle: a };
    }
  }
}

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

  const corner = cornerAttr();
  const floorAt = () => sampleFloorMask(mask, level, positionWorld.xz);
  const wetAt = () => {
    const m = floorAt();
    return puddleMask(positionWorld.xz, m.g.mul(1.4).sub(0.6), shapeFor()).mul(m.r);
  };

  // Footprints.
  const pools = new QuadBatch(n, [
    { name: 'aCentre', size: 4 },
    { name: 'aSize', size: 4 },
    { name: 'aTint', size: 3 },
    { name: 'aLevel', size: 1, dynamic: true },
  ]);
  const c = new THREE.Color();
  level.lights.forEach((l, i) => {
    const f = footprint(l, level);
    c.setHex(l.color);
    const k = Math.min(3, l.intensity / 4) * f.gain;
    pools.set('aCentre', i, l.x + f.ox, l.z + f.oz, f.angle, f.round);
    pools.set('aSize', i, f.sx, f.sz, l.kind === 'sign' || l.kind === 'crt' ? 1 : 0, 0);
    pools.set('aTint', i, c.r * k, c.g * k, c.b * k);
    pools.set('aLevel', i, 1);
  });
  const ctr = attribute('aCentre', 'vec4');
  const sz = attribute('aSize', 'vec4');
  const poolMat = createAdditiveMaterial('glow-pools');
  const q = vec2(corner.x.mul(2), corner.y.sub(0.5).mul(2)); // -1..1
  const ca = cos(ctr.z);
  const sa = sin(ctr.z);
  const lx = q.x.mul(sz.x);
  const lz = q.y.mul(sz.y);
  poolMat.positionNode = vec3(
    ctr.x.add(lx.mul(ca)).add(lz.mul(sa)),
    0.025,
    ctr.y.sub(lx.mul(sa)).add(lz.mul(ca)),
  );
  // Rounded-rectangle falloff (round = 1 is an ellipse).
  const inner = float(1).sub(ctr.w);
  const dq = max(q.abs().sub(inner), vec2(0, 0)).div(ctr.w.max(0.05));
  const d = length(dq);
  const topHat = smoothstep(1.0, 0.55, d)
    .mul(0.7)
    .add(smoothstep(0.6, 0.0, d).mul(0.3));
  // Signs and screens throw light forward: fade toward the wall side (local -z).
  const spill = sz.z.mul(smoothstep(-1.0, 0.2, q.y)).add(sz.z.oneMinus());
  const grime = sampleNoise(positionWorld.xz.mul(0.31)).r.mul(0.7).add(0.5);
  const poolFloor = floorAt();
  const poolWet = wetAt();
  poolMat.colorNode = attribute('aTint', 'vec3')
    .mul(attribute('aLevel', 'float'))
    .mul(topHat)
    .mul(spill)
    .mul(grime)
    .mul(poolFloor.r)
    .mul(poolWet.mul(GLOW.wetBoost).add(GLOW.dryShare));
  meshes.push(quadMesh(pools, poolMat, 'glow-pools'));
  mats.push(poolMat);
  batches.push(pools);

  // Reflection streaks.
  if (streaks) {
    const sb = new QuadBatch(n, [
      { name: 'aLight', size: 4 },
      { name: 'aTint', size: 3 },
      { name: 'aLevel', size: 1, dynamic: true },
    ]);
    level.lights.forEach((l, i) => {
      c.setHex(l.color);
      const k = Math.min(3, l.intensity / 4) * (GLOW.streakKind[l.kind] ?? 0.5);
      sb.set('aLight', i, l.x, l.y, l.z, l.radius);
      sb.set('aTint', i, c.r * k, c.g * k, c.b * k);
      sb.set('aLevel', i, 1);
    });
    const light = attribute('aLight', 'vec4');
    const mat = createAdditiveMaterial('glow-streaks');
    const C = cameraPosition;
    const ly = light.y.max(0.2);
    const t = C.y.div(C.y.add(ly));
    const P = vec2(C.x.add(light.x.sub(C.x).mul(t)), C.z.add(light.z.sub(C.z).mul(t)));
    const dir = normalize(vec2(C.x, C.z).sub(P).add(vec2(1e-4, 0)));
    const perp = vec2(dir.y.negate(), dir.x);
    const len = float(GLOW.streakLength).mul(ly.mul(0.25).add(0.4));
    const across = corner.x.mul(GLOW.streakWidth);
    const along = corner.y.mul(len).sub(len.mul(0.18));
    const xz = P.add(perp.mul(across)).add(dir.mul(along));
    mat.positionNode = vec3(xz.x, 0.03, xz.y);
    // Wobble across, sliced along into ripple bands that crawl with the rain.
    const wob = sampleNoise(
      vec2(positionWorld.x.mul(0.35), positionWorld.z.mul(0.35)).add(u.time.mul(0.06)),
    ).r.sub(0.5);
    const ax = corner.x.mul(2).add(wob.mul(0.7)).abs();
    const core = float(1).sub(ax).max(0).pow(3);
    const bands = smoothstep(
      0.25,
      0.75,
      fract(corner.y.mul(len.mul(2.2)).add(wob.mul(1.5)).sub(u.time.mul(0.4))),
    )
      .mul(0.65)
      .add(0.35);
    const shapeAlong = smoothstep(0.0, 0.12, corner.y).mul(smoothstep(1.0, 0.2, corner.y).pow(1.5));
    mat.colorNode = attribute('aTint', 'vec3')
      .mul(attribute('aLevel', 'float'))
      .mul(core)
      .mul(bands)
      .mul(shapeAlong)
      .mul(mix(floorAt().b.mul(GLOW.dampStreak), float(1), wetAt()).mul(floorAt().r))
      .mul(GLOW.streakGain);
    meshes.push(quadMesh(sb, mat, 'glow-streaks'));
    mats.push(mat);
    batches.push(sb);
  }

  return {
    meshes,
    update(levels, real) {
      const p = pools;
      for (let i = 0; i < n; i++) {
        const w = real[i] ?? 0;
        const under = 1 - w * (1 - GLOW.poolUnderReal);
        p.set('aLevel', i, (levels[i] ?? 1) * under);
      }
      p.touch('aLevel');
      const s = batches[1];
      if (s) {
        for (let i = 0; i < n; i++) s.set('aLevel', i, levels[i] ?? 1);
        s.touch('aLevel');
      }
    },
    dispose() {
      for (const b of batches) b.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
