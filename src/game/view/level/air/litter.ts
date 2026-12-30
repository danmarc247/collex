/**
 * Litter: scraps of paper and wrappers lying on floor cells, twitching and sliding a little in
 * the wind. Lit (standard material) so they catch neon. Mid and high tiers. One draw call.
 */
import { attribute, cameraViewMatrix, cos, float, normalize, sin, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { HEX_APOTHEM, hexToWorld } from '../../../../sim/core';
import { type Level, Tile } from '../../../../sim/level';
import type { ZonePalette } from '../harmony/zonePalettes';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { viewRng } from '../rng';
import { WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { type AirPart, NO_AIR } from './shafts';

const SHADES = [0x8a8678, 0x6e6a5e, 0x9a2a3a, 0x2a6a7a, 0xb0a890];

export function createLitter(level: Level, count: number, u: LevelUniforms, palette?: ZonePalette): AirPart {
  if (count <= 0) return NO_AIR;
  const floors: number[] = [];
  for (let i = 0; i < level.tiles.length; i++) if (level.tiles[i] === Tile.FLOOR) floors.push(i);
  if (floors.length === 0) return NO_AIR;
  const batch = new QuadBatch(count, [
    { name: 'aPiece', size: 4 },
    { name: 'aShade', size: 3 },
  ]);
  const rng = viewRng(level.seed ^ 0x1177e);
  const c = new THREE.Color();
  const shades = palette ? [palette.base, palette.second, palette.metal] : SHADES;
  for (let i = 0; i < count; i++) {
    const cell = floors[Math.floor(rng() * floors.length)] ?? 0;
    const wpos = hexToWorld(cell % level.w, Math.floor(cell / level.w));
    const x = wpos.x + (rng() - 0.5) * HEX_APOTHEM * 1.4;
    const z = wpos.z + (rng() - 0.5) * HEX_APOTHEM * 1.4;
    batch.set('aPiece', i, x, z, rng() * 6.283, 0.12 + rng() * 0.16);
    c.setHex(shades[Math.floor(rng() * shades.length)] ?? 0x8a8678);
    batch.set('aShade', i, c.r, c.g, c.b);
  }
  const p = attribute('aPiece', 'vec4');
  const corner = cornerAttr();
  const t = u.airTime;
  const gust = sin(t.mul(0.8).add(p.z.mul(9)))
    .mul(0.5)
    .add(0.5)
    .pow(3);
  const slide = gust.mul(0.25);
  const ang = p.z.add(gust.mul(0.6));
  const lx = corner.x.mul(p.w);
  const lz = corner.y.sub(0.5).mul(p.w.mul(0.7));
  const rx = lx.mul(cos(ang)).sub(lz.mul(sin(ang)));
  const rz = lx.mul(sin(ang)).add(lz.mul(cos(ang)));
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'litter';
  mat.side = THREE.DoubleSide;
  mat.positionNode = vec3(
    p.x.add(rx).add(slide.mul(WEATHER.wind.x * 0.4)),
    float(0.02).add(corner.x.abs().mul(gust.mul(0.05))),
    p.y.add(rz).add(slide.mul(WEATHER.wind.z * 0.4)),
  );
  mat.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  mat.colorNode = vec4(attribute('aShade', 'vec3').mul(0.45), 1);
  mat.roughnessNode = float(0.5);
  const mesh = quadMesh(batch, mat, 'litter');
  mesh.receiveShadow = true;
  return {
    mesh,
    update() {},
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
