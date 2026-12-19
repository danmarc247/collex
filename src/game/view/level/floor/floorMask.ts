/**
 * Hexagonal floor mask: world-space data texture rasterized at 2 px/m over the hex grid's
 * world bounds (`hexWorldBounds`).
 *
 * R = 1 on floor hexes (0 on walls/void), G = wetness 0..1. Sampled at uv = world.xz / (worldW, worldH).
 */
import { texture, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx/tsl';
import { hexWorldBounds, worldToHex } from '../../../../sim/hex';
import { type Level, Tile } from '../../../../sim/level/schema';
import { FLOOR } from '../tuning';

const PPM = 2;

export function createFloorMask(level: Level): THREE.DataTexture {
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const tw = Math.max(4, Math.ceil(worldW * PPM));
  const th = Math.max(4, Math.ceil(worldH * PPM));
  const data = new Uint8Array(tw * th * 4);
  const tmp = { col: 0, row: 0 };

  for (let py = 0; py < th; py++) {
    const wz = ((py + 0.5) / th) * worldH;
    for (let px = 0; px < tw; px++) {
      const wx = ((px + 0.5) / tw) * worldW;
      const { col, row } = worldToHex(wx, wz, tmp);
      const inside = col >= 0 && row >= 0 && col < level.w && row < level.h;
      const idx = inside ? row * level.w + col : -1;
      const floor = idx >= 0 && level.tiles[idx] === Tile.FLOOR;
      const look = floor ? FLOOR[level.surface[idx] ?? 0] : undefined;
      const wet = look ? Math.min(1, Math.max(0, (look.wet + 0.6) / 1.4)) : 0;
      const o = (py * tw + px) * 4;
      data[o] = floor ? 255 : 0;
      data[o + 1] = floor ? Math.round(wet * 255) : 0;
      data[o + 2] = 0;
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, tw, th, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'level-floor-mask';
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/** TSL: mask RGBA at world xz. */
export function sampleFloorMask(mask: THREE.DataTexture, level: { w: number; h: number }, world: Vec2Node) {
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  return texture(mask, world.div(vec2(worldW, worldH)));
}
