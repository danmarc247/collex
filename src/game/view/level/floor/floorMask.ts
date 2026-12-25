/**
 * Hexagonal floor mask: world-space data texture rasterized at 2 px/m over the hex grid's
 * world bounds (`hexWorldBounds`).
 *
 * R = 1 on floor hexes (0 on walls/void), G = wetness 0..1. Sampled at uv = world.xz / (worldW, worldH).
 */
import { texture, uniform } from 'three/tsl';
import type { UniformNode } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx';
import { HEX_ROW, HEX_W, hexWorldBounds } from '../../../../sim/core';
import { type Level, Tile } from '../../../../sim/level';
import { FLOOR } from '../tuning';

const PPM = 2;
const INV_HEX_W = 1 / HEX_W;
const INV_HEX_ROW = 1 / HEX_ROW;
const HALF_HEX_W = 0.5 * HEX_W;
const HALF_HEX_ROW = 0.5 * HEX_ROW;

const WET_BYTES = (() => {
  let maxKey = 0;
  for (const key of Object.keys(FLOOR)) maxKey = Math.max(maxKey, Number(key));
  const table = new Uint8Array(maxKey + 1);
  for (let s = 0; s <= maxKey; s++) {
    const look = FLOOR[s];
    if (!look) continue;
    const wet = Math.min(1, Math.max(0, (look.wet + 0.6) / 1.4));
    table[s] = Math.round(wet * 255);
  }
  return table;
})();

const maskWorldSize = new WeakMap<
  THREE.DataTexture,
  { u: UniformNode<'vec2', THREE.Vector2>; w: number; h: number }
>();

export function createFloorMask(level: Level): THREE.DataTexture {
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const tw = Math.max(4, Math.ceil(worldW * PPM));
  const th = Math.max(4, Math.ceil(worldH * PPM));
  const data = new Uint8Array(tw * th * 4);
  const lw = level.w;
  const lh = level.h;
  const tiles = level.tiles;
  const surfaces = level.surface;
  const stepX = worldW / tw;
  const stepZ = worldH / th;
  const qfStep = stepX * INV_HEX_W;
  const qfStart = (0.5 * stepX - HALF_HEX_W) * INV_HEX_W;

  for (let py = 0; py < th; py++) {
    const wz = (py + 0.5) * stepZ;
    const rf = (wz - HALF_HEX_ROW) * INV_HEX_ROW;
    const rr0 = Math.round(rf);
    const dr = Math.abs(rr0 - rf);
    const qfRowBase = qfStart - rf * 0.5;
    let o = py * tw * 4;
    for (let px = 0; px < tw; px++, o += 4) {
      const qf = qfRowBase + px * qfStep;
      const sf = -qf - rf;
      let rq = Math.round(qf);
      let rr = rr0;
      const rs = Math.round(sf);
      const dq = Math.abs(rq - qf);
      const ds = Math.abs(rs - sf);
      if (dq > dr && dq > ds) rq = -rr - rs;
      else if (dr > ds) rr = -rq - rs;
      const col = (rq + ((rr - (rr & 1)) >> 1)) | 0;
      const row = rr | 0;
      if (col >= 0 && row >= 0 && col < lw && row < lh) {
        const idx = row * lw + col;
        if (tiles[idx] === Tile.FLOOR) {
          data[o] = 255;
          data[o + 1] = WET_BYTES[surfaces[idx] ?? 0] ?? 0;
        }
      }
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

/** TSL: mask RGBA at world xz. Uses a uniform world size so ShaderKeeper reuses shaders across map sizes. */
export function sampleFloorMask(mask: THREE.DataTexture, level: { w: number; h: number }, world: Vec2Node) {
  let entry = maskWorldSize.get(mask);
  if (!entry || entry.w !== level.w || entry.h !== level.h) {
    const { worldW, worldH } = hexWorldBounds(level.w, level.h);
    if (entry) {
      entry.u.value.set(worldW, worldH);
      entry.w = level.w;
      entry.h = level.h;
    } else {
      entry = { u: uniform(new THREE.Vector2(worldW, worldH)), w: level.w, h: level.h };
      maskWorldSize.set(mask, entry);
    }
  }
  return texture(mask, world.div(entry.u));
}
