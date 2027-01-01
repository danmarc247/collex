import * as THREE from 'three/webgpu';
import { HEX_DIRS, hexToWorld } from '../../../sim/core';
import { type Level, Tile } from '../../../sim/level';
import { mounts } from '../../contracts/shiftMachines';
import { recolour } from './harmony/finishes';
import type { ZonePalette } from './harmony/zonePalettes';
import { FX } from './kit/partKit';
import { castKit } from './props/propBuilders';
import { viewRng } from './rng';

interface Fitting {
  x: number;
  z: number;
  yaw: number;
  variant: number;
}

/** Sample the perimeter without consuming world RNG, adding obstacles or marking tiles. */
export function serviceSites(level: Level) {
  const { w, tiles } = level;
  const candidates: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== Tile.FLOOR) continue;
    const row = Math.floor(i / w),
      col = i % w;
    for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
      if (col + dc < 0 || col + dc >= w || tiles[i + dc + dr * w] !== Tile.WALL) continue;
      candidates.push(i);
      break;
    }
  }
  const rng = viewRng((level.theme === 'hub' ? level.depth : level.seed) ^ 0x570b33);
  const sites: Fitting[] = [];
  const max = Math.min(14, Math.max(6, Math.ceil(candidates.length / 52)));
  const reserved = [level.start, level.exit, ...level.stations, ...level.props];
  const machines = level.theme === 'hub' ? mounts(level.depth) : [];
  while (sites.length < max && candidates.length) {
    const k = Math.floor(rng() * candidates.length);
    const i = candidates[k] as number;
    candidates[k] = candidates[candidates.length - 1] as number;
    candidates.pop();
    const row = Math.floor(i / w),
      col = i % w;
    const p = hexToWorld(col, row);
    const near = (q: { x: number; z: number }) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
    if (machines.some((s) => near(s) < 2.2 ** 2)) continue;
    if (sites.some((s) => near(s) < 20) || reserved.some((s) => near(s) < 1.9)) continue;
    for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
      if (col + dc < 0 || col + dc >= w || tiles[i + dc + dr * w] !== Tile.WALL) continue;
      const wall = hexToWorld(col + dc, row + dr);
      const yaw = Math.atan2(p.x - wall.x, p.z - wall.z);
      sites.push({
        x: (p.x + wall.x) / 2 + Math.sin(yaw) * 0.08,
        z: (p.z + wall.z) / 2 + Math.cos(yaw) * 0.08,
        yaw,
        variant: sites.length % 2,
      });
      break;
    }
  }
  return sites;
}

/** One draw per casting, shared with the level's normal-mapped prop material. */
export function mountFittings(sites: readonly Fitting[], material: THREE.Material, palette?: ZonePalette) {
  const meshes: THREE.InstancedMesh[] = [];
  const matrix = new THREE.Matrix4();
  for (const variant of [0, 1]) {
    const batch = sites.filter((s) => s.variant === variant);
    if (!batch.length) continue;
    const geometry = castKit(`service_drop${variant}`, FX.FAULT);
    if (palette) recolour(geometry, palette);
    const mesh = new THREE.InstancedMesh(geometry, material, batch.length);
    mesh.name = `coolant-return-${variant}`;
    batch.forEach(({ x, z, yaw }, i) => {
      mesh.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(x, 0, z));
    });
    meshes.push(mesh);
  }
  return meshes;
}
