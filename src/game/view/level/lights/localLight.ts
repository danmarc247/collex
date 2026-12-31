/**
 * Local light: figures and props take on the colour of the neon near them, also where none of the few
 * real lights of the pool reaches.
 *
 * One small `LightProbeGrid` (three r188) spans the Zone at breast height, its L2 spherical-harmonic
 * atlas filled once on load from the lamp table of the level. Only the Zone's own lamps enter it, so a
 * Zone keeps its two neon hues and walls stop the light. Filling the atlas from the lamp table takes a
 * few milliseconds instead of rendering six cube faces per probe and never counts the sky light twice.
 *
 * Floors and walls carry the palette of a Zone and stay as they are (`NO_LOCAL_LIGHT`).
 */
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import { ATLAS_PADDING, LightProbeGridNode } from 'three/addons/tsl/lighting/LightProbeGridNode.js';
import * as THREE from 'three/webgpu';
import { hexWorldBounds, worldToHex } from '../../../../sim/core';
import { type Level, lineOfSight, Tile } from '../../../../sim/level';
import { roomSide } from '../harmony/roomSide';
import { isNeon } from '../harmony/zoneLights';

/** `material.userData` key: this surface does not take part. */
export const NO_LOCAL_LIGHT = 'noLocalLight';

export const LOCAL_LIGHT = {
  /** Metres between two probes of the grid (capped so the 7-subvolume 3D atlas stays small). */
  spacing: 1.5,
  maxProbes: 112,
  /** Height of the probe layer over the floor, and vertical span of the grid box. */
  height: 1.1,
  boxCenterY: 3,
  boxHeight: 16,
  /** Reach as a multiple of the radius of a lamp. */
  reach: 1.3,
  /** Distance in metres at which a lamp has half its strength. */
  half: 1.8,
  strength: 2.2,
} as const;

const SH_FLOATS = 27;

export interface LocalGrid {
  readonly w: number;
  readonly h: number;
  readonly worldW: number;
  readonly worldH: number;
  /** 9 L2 spherical-harmonic RGB coefficients (27 floats) per probe `(x + z * w)`. */
  readonly sh: Float32Array;
}

/** L2 spherical-harmonic light at every probe of the grid. Deterministic, a few ms for the largest Zone. */
export function bakeLocalLight(level: Pick<Level, 'w' | 'h' | 'tiles' | 'lights'>): LocalGrid {
  const L = LOCAL_LIGHT;
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const w = Math.min(L.maxProbes, Math.max(1, Math.ceil(worldW / L.spacing)));
  const h = Math.min(L.maxProbes, Math.max(1, Math.ceil(worldH / L.spacing)));
  const cells = w * h;
  const open = new Uint8Array(cells);
  const xs = Float64Array.from({ length: w }, (_, i) => ((i + 0.5) / w) * worldW);
  const zs = Float64Array.from({ length: h }, (_, i) => ((i + 0.5) / h) * worldH);
  const cell = { col: 0, row: 0 };
  const p = { x: 0, z: 0 };
  for (let i = 0; i < cells; i++) {
    const { col, row } = worldToHex(xs[i % w] ?? 0, zs[Math.floor(i / w)] ?? 0, cell);
    if (
      col >= 0 &&
      row >= 0 &&
      col < level.w &&
      row < level.h &&
      level.tiles[row * level.w + col] === Tile.FLOOR
    )
      open[i] = 1;
  }
  const raw = new Float32Array(cells * SH_FLOATS);
  const color = new THREE.Color();
  const basis = new Float32Array(9);
  for (const lamp of level.lights) {
    // Fire has a colour of its own, which would be a third hue.
    if (!isNeon(lamp.kind)) continue;
    const side = roomSide(level, lamp);
    const from = { x: lamp.x + side.x, z: lamp.z + side.z };
    const reach = lamp.radius * L.reach;
    color.setHex(lamp.color).multiplyScalar(lamp.intensity * L.strength);
    const x0 = Math.max(0, Math.floor(((from.x - reach) / worldW) * w));
    const x1 = Math.min(w - 1, Math.ceil(((from.x + reach) / worldW) * w));
    const z0 = Math.max(0, Math.floor(((from.z - reach) / worldH) * h));
    const z1 = Math.min(h - 1, Math.ceil(((from.z + reach) / worldH) * h));
    const dy = Math.max(0.4, lamp.y) - L.height;
    const reachSquared = reach * reach;
    for (let j = z0; j <= z1; j++) {
      p.z = zs[j] ?? 0;
      const dz = from.z - p.z;
      for (let k = x0; k <= x1; k++) {
        const i = j * w + k;
        if (!open[i]) continue;
        p.x = xs[k] ?? 0;
        const dx = from.x - p.x;
        if (dx * dx + dy * dy + dz * dz >= reachSquared) continue;
        const d = Math.hypot(dx, dy, dz);
        if (d >= reach || !lineOfSight(level, p, from)) continue;
        open[i] = 2; // Lit. Open but unlit neighbours still contribute to the filter weight.
        const e = (1 - (d / reach) ** 4) ** 2 / (1 + (d / L.half) ** 2);
        const n = Math.max(d, 0.5);
        const ux = dx / n;
        const uy = dy / n;
        const uz = dz / n;
        basis[0] = 0.282095 * e;
        basis[1] = 0.488603 * uy * e;
        basis[2] = 0.488603 * uz * e;
        basis[3] = 0.488603 * ux * e;
        basis[4] = 1.092548 * ux * uy * e;
        basis[5] = 1.092548 * uy * uz * e;
        basis[6] = 0.315392 * (3 * uz * uz - 1) * e;
        basis[7] = 1.092548 * ux * uz * e;
        basis[8] = 0.546274 * (ux * ux - uy * uy) * e;
        const base = i * SH_FLOATS;
        for (let c = 0; c < 9; c++) {
          const b = basis[c] ?? 0;
          const o = base + c * 3;
          raw[o] = (raw[o] ?? 0) + color.r * b;
          raw[o + 1] = (raw[o + 1] ?? 0) + color.g * b;
          raw[o + 2] = (raw[o + 2] ?? 0) + color.b * b;
        }
      }
    }
  }
  return { w, h, worldW, worldH, sh: spread(raw, open, w, h) };
}

/** Mean of the open probes around each probe: soft at corners, and no dark rim along walls. */
function spread(raw: Float32Array, open: Uint8Array, w: number, h: number): Float32Array {
  const out = new Float32Array(raw.length);
  const cells = w * h;
  for (let i = 0; i < cells; i++) {
    const x = i % w;
    const z = Math.floor(i / w);
    let lit = false;
    let weight = 0;
    const base = i * SH_FLOATS;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h || !open[nz * w + nx]) continue;
        const f = dx === 0 && dz === 0 ? 4 : dx === 0 || dz === 0 ? 2 : 1;
        weight += f;
        if (open[nz * w + nx] !== 2) continue;
        lit = true;
        const from = (nz * w + nx) * SH_FLOATS;
        for (let s = 0; s < SH_FLOATS; s++) out[base + s] = (out[base + s] ?? 0) + (raw[from + s] ?? 0) * f;
      }
    }
    if (lit) for (let s = 0; s < SH_FLOATS; s++) out[base + s] = (out[base + s] ?? 0) / weight;
  }
  return out;
}

/** Packs 9 RGB SH coefficients per probe into `LightProbeGrid`'s 7 padded RGBA HalfFloat sub-volumes. */
function packProbeAtlas(grid: LocalGrid): THREE.Data3DTexture {
  const { w, h, sh } = grid;
  const padded = h + 2 * ATLAS_PADDING;
  const depth = 7 * padded;
  const half = new Uint16Array(w * depth * 4);
  const hf = (v: number) => THREE.DataUtils.toHalfFloat(Math.min(65504, Math.max(-65504, v)));
  const writeSlice = (t: number, sliceZ: number, iz: number) => {
    const sliceOffset = (t * padded + sliceZ) * w * 4;
    for (let ix = 0; ix < w; ix++) {
      const b = (iz * w + ix) * SH_FLOATS;
      const o = sliceOffset + ix * 4;
      const start = t * 4;
      for (let k = 0; k < 4; k++) {
        const idx = start + k;
        const value = idx < SH_FLOATS ? sh[b + idx] : 0;
        if (value) half[o + k] = hf(value);
      }
    }
  };
  for (let t = 0; t < 7; t++) {
    for (let iz = 0; iz < h; iz++) {
      writeSlice(t, ATLAS_PADDING + iz, iz);
      if (iz === 0) {
        for (let p = 0; p < ATLAS_PADDING; p++) writeSlice(t, p, 0);
      }
      if (iz === h - 1) {
        for (let p = 0; p < ATLAS_PADDING; p++) writeSlice(t, ATLAS_PADDING + h + p, h - 1);
      }
    }
  }
  const map = new THREE.Data3DTexture(half, w, 1, depth);
  map.name = 'local-light';
  map.format = THREE.RGBAFormat;
  map.type = THREE.HalfFloatType;
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  return map;
}

export class ZoneLightProbeGrid extends LightProbeGrid {}

class ZoneLightProbeGridNode extends LightProbeGridNode {
  static get type() {
    return 'ZoneLightProbeGridNode';
  }
  override setup(builder: THREE.NodeBuilder) {
    if (builder.material?.userData[NO_LOCAL_LIGHT]) return;
    return super.setup(builder);
  }
}
ZoneLightProbeGrid.registerNode(ZoneLightProbeGridNode);

/** Floors and walls: their palette is the face of a Zone, no lamp tints it from here. */
export function keepOwnLight(mesh: THREE.Mesh): void {
  for (const m of [mesh.material].flat()) m.userData[NO_LOCAL_LIGHT] = true;
}

export interface LocalLightPart {
  /** Goes into the group of the level like every other part. */
  readonly mesh: LightProbeGrid;
  update(): void;
  dispose(): void;
}

export function createLocalLight(level: Level, strength: number): LocalLightPart {
  const baked = bakeLocalLight(level);
  const map = packProbeAtlas(baked);
  const grid = new ZoneLightProbeGrid(baked.worldW, LOCAL_LIGHT.boxHeight, baked.worldH, baked.w, 1, baked.h);
  // Release the empty RenderTarget3D that LightProbeGrid allocates for GPU cubemap bakes.
  const internal = grid as unknown as { _renderTarget: THREE.RenderTarget3D | null };
  internal._renderTarget?.dispose();
  internal._renderTarget = null;
  grid.texture = map;
  grid.name = 'local-light';
  grid.intensity = strength;
  grid.position.set(baked.worldW / 2, LOCAL_LIGHT.boxCenterY, baked.worldH / 2);
  grid.updateBoundingBox();
  return {
    mesh: grid,
    update() {},
    dispose() {
      grid.removeFromParent();
      grid.dispose();
      map.dispose();
    },
  };
}
