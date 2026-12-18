/**
 * Wall field: a smooth, higher-resolution companion of the floor mask, for grime and water that
 * gather along walls, around drains and under props.
 *
 * FIELD.texelsPerMetre texels per metre, linear filtering, sampled at uv = world xz / (w, h):
 *  - R: distance to the nearest non-floor cell (wall or void), 0..FIELD.wallRange -> 0..1
 *  - G: drain proximity, 1 at a drain falling to 0 at FIELD.drainRange
 *  - B: contact shadow under solid props (soft blob), 0..1
 *  - A: 1
 */
import { texture, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec2Node } from '../../../../engine/fx/tsl';
import { cellIndex, type Level, Tile } from '../../../../sim/level/schema';
import { FIELD } from '../tuning';

export function buildFieldMap(level: Level, drains: readonly { x: number; z: number }[]): THREE.DataTexture {
  const tpm = FIELD.texelsPerMetre;
  const W = level.w * tpm;
  const H = level.h * tpm;
  const data = new Uint8Array(W * H * 4);
  const solid = (cx: number, cy: number) =>
    cx < 0 ||
    cy < 0 ||
    cx >= level.w ||
    cy >= level.h ||
    level.tiles[cellIndex(level, cx, cy)] !== Tile.FLOOR;
  const reach = Math.ceil(FIELD.wallRange) + 1;

  // Distance to the nearest solid cell rectangle, per texel centre.
  for (let ty = 0; ty < H; ty++) {
    const z = (ty + 0.5) / tpm;
    const cy = Math.floor(z);
    for (let tx = 0; tx < W; tx++) {
      const x = (tx + 0.5) / tpm;
      const cx = Math.floor(x);
      let best: number = FIELD.wallRange;
      if (solid(cx, cy)) best = 0;
      else
        for (let j = -reach; j <= reach; j++)
          for (let i = -reach; i <= reach; i++) {
            if (!solid(cx + i, cy + j)) continue;
            const dx = Math.max(cx + i - x, 0, x - (cx + i + 1));
            const dz = Math.max(cy + j - z, 0, z - (cy + j + 1));
            const d = Math.hypot(dx, dz);
            if (d < best) best = d;
          }
      const o = (ty * W + tx) * 4;
      data[o] = Math.round((best / FIELD.wallRange) * 255);
      data[o + 3] = 255;
    }
  }

  // Splat helper: max-blend a soft disc into one channel.
  const disc = (x: number, z: number, r: number, ch: number, gain: number) => {
    const x0 = Math.max(0, Math.floor((x - r) * tpm));
    const x1 = Math.min(W - 1, Math.ceil((x + r) * tpm));
    const z0 = Math.max(0, Math.floor((z - r) * tpm));
    const z1 = Math.min(H - 1, Math.ceil((z + r) * tpm));
    for (let ty = z0; ty <= z1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        const d = Math.hypot((tx + 0.5) / tpm - x, (ty + 0.5) / tpm - z) / r;
        if (d >= 1) continue;
        const v = Math.round((1 - d * d) * gain * 255);
        const o = (ty * W + tx) * 4 + ch;
        if (v > (data[o] ?? 0)) data[o] = v;
      }
  };
  for (const d of drains) disc(d.x, d.z, FIELD.drainRange, 1, 1);
  for (const p of level.props) if (p.solid) disc(p.x, p.z, 0.95, 2, 0.85);

  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'level-wall-field';
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/** TSL: field RGBA at world xz. */
export function sampleField(field: THREE.DataTexture, level: { w: number; h: number }, world: Vec2Node) {
  return texture(field, world.div(vec2(level.w, level.h)));
}
