/**
 * Floor mask: a tiny per-cell data texture other effects use to ask "is there wet floor here?".
 *
 * R = 1 on floor cells, G = wetness 0..1 (from the surface kind's puddle bias), B = rain
 * dampness of the surface kind. Linear filtering
 * blends neighbouring cells, so masks fade softly at walls and surface borders. Sampled at
 * uv = world xz / (w, h), like the paint layer.
 */
import { texture, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx/tsl';
import { type Level, Tile } from '../../../../sim/level/schema';
import { FLOOR } from '../tuning';

export function createFloorMask(level: Level): THREE.DataTexture {
  const data = new Uint8Array(level.w * level.h * 4);
  for (let i = 0; i < level.w * level.h; i++) {
    const floor = level.tiles[i] === Tile.FLOOR;
    const look = FLOOR[level.surface[i] ?? 0];
    const wet = look ? Math.min(1, Math.max(0, (look.wet + 0.6) / 1.4)) : 0;
    data[i * 4] = floor ? 255 : 0;
    data[i * 4 + 1] = floor ? Math.round(wet * 255) : 0;
    data[i * 4 + 2] = floor && look ? Math.round(look.damp * 255) : 0;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, level.w, level.h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'level-floor-mask';
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/** TSL: mask RGBA at world xz. */
export function sampleFloorMask(mask: THREE.DataTexture, level: { w: number; h: number }, world: Vec2Node) {
  return texture(mask, world.div(vec2(level.w, level.h)));
}
