/**
 * Light cookies (gobos): patterned light thrown on the floor under some lamps, as if the beam
 * passed a window grid, blinds, or a slowly turning ventilation fan. Pattern per lamp from its
 * index. Additive decals flickering with their lamp. Mid and high tiers. One draw call.
 */
import { atan, attribute, cos, float, fract, length, mix, smoothstep, step, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { softDisc } from '../../../../engine/fx/glow';
import { createAdditiveMaterial } from '../../../../engine/materials/additive';
import type { Level } from '../../../../sim/level/schema';
import { sampleFloorMask } from '../floor/floorMask';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import type { LevelUniforms } from '../uniforms';
import { GOBO_KINDS, pickLights } from './lightPicks';
import { type AirPart, NO_AIR } from './shafts';

const GAIN = 0.18;

export function createGobos(level: Level, mask: THREE.DataTexture, u: LevelUniforms): AirPart {
  // Every second eligible lamp gets a cookie, so not every pool is patterned.
  const picks = pickLights(level, GOBO_KINDS).filter((_, i) => i % 2 === 0);
  if (picks.length === 0) return NO_AIR;
  const batch = new QuadBatch(picks.length, [
    { name: 'aAnchor', size: 4 },
    { name: 'aTint', size: 4 },
    { name: 'aLevel', size: 1, dynamic: true },
  ]);
  const c = new THREE.Color();
  picks.forEach((li, i) => {
    const l = level.lights[li];
    if (!l) return;
    c.setHex(l.color);
    batch.set('aAnchor', i, l.x, l.z, Math.min(3.2, l.radius * 0.55), (li * 7) % 3);
    batch.set('aTint', i, c.r, c.g, c.b, l.rot * 1.5708);
    batch.set('aLevel', i, 1);
  });
  const a = attribute('aAnchor', 'vec4');
  const tint = attribute('aTint', 'vec4');
  const corner = cornerAttr();
  const mat = createAdditiveMaterial('gobos');
  mat.positionNode = vec3(
    a.x.add(corner.x.mul(a.z).mul(2)),
    0.028,
    a.y.add(corner.y.sub(0.5).mul(a.z).mul(2)),
  );
  const q = vec2(corner.x, corner.y.sub(0.5)).mul(2);
  // Rotate the pattern by the lamp's orientation.
  const ca = cos(tint.w);
  const sa = cos(tint.w.add(1.5708)).negate();
  const r = vec2(q.x.mul(ca).sub(q.y.mul(sa)), q.x.mul(sa).add(q.y.mul(ca)));
  // 0: window grid, 1: blinds, 2: turning fan.
  const grid = step(0.18, fract(r.x.mul(2.2)).sub(0.5).abs().mul(2).oneMinus()).mul(
    step(0.18, fract(r.y.mul(2.2)).sub(0.5).abs().mul(2).oneMinus()),
  );
  const blinds = smoothstep(0.35, 0.55, fract(r.y.mul(5.5)));
  const ang = atan(r.y, r.x).add(u.airTime.mul(0.9));
  const fan = smoothstep(0.1, 0.4, cos(ang.mul(3)))
    .oneMinus()
    .max(smoothstep(0.18, 0.12, length(r)));
  const kind = a.w;
  const isK = (n: number) => step(kind.sub(n).abs(), float(0.5));
  const pattern = grid
    .mul(isK(0))
    .add(blinds.mul(isK(1)))
    .add(fan.mul(isK(2)));
  const wpos = vec2(a.x.add(corner.x.mul(a.z).mul(2)), a.y.add(corner.y.sub(0.5).mul(a.z).mul(2)));
  const m = sampleFloorMask(mask, level, wpos);
  const lpos = vec2(a.x, a.y);
  const vis = smoothstep(
    0.15,
    0.65,
    sampleFloorMask(mask, level, mix(lpos, wpos, 0.35)).r.mul(
      sampleFloorMask(mask, level, mix(lpos, wpos, 0.7)).r,
    ),
  );
  mat.colorNode = tint.xyz
    .mul(attribute('aLevel', 'float'))
    .mul(pattern)
    .mul(softDisc(vec2(corner.x.add(0.5), corner.y), 1.4))
    .mul(m.r)
    .mul(vis)
    .mul(GAIN);
  const mesh = quadMesh(batch, mat, 'gobos');
  return {
    mesh,
    update(levels) {
      for (let i = 0; i < picks.length; i++) batch.set('aLevel', i, levels[picks[i] ?? 0] ?? 1);
      batch.touch('aLevel');
    },
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
