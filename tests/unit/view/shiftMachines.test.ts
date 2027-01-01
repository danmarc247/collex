import { MeshStandardMaterial } from 'three/webgpu';
import { expect, test } from 'vitest';
import { machines, mounts } from '../../../src/game/contracts/shiftMachines';
import { serviceSites } from '../../../src/game/view/level/serviceDrops';
import { createShiftMachines } from '../../../src/game/view/level/shiftMachines';
import { worldToHex } from '../../../src/sim/core';
import { buildLevel, Tile } from '../../../src/sim/level';

test('five distinct machines on actual walls with clear service access and a still pose', () => {
  expect(new Set(machines.map((m) => m.name)).size).toBe(5);
  const mat = new MeshStandardMaterial();
  for (const [depth, machine] of machines.entries()) {
    const level = buildLevel('hub', 7, depth);
    const spots = mounts(depth);
    for (const p of spots) {
      for (const [d, tile] of [
        [-0.35, Tile.WALL],
        [0.35, Tile.FLOOR],
      ] as const) {
        const { col, row } = worldToHex(p.x + d * Math.sin(p.yaw), p.z + d * Math.cos(p.yaw));
        expect(level.tiles[row * level.w + col], machine.name).toBe(tile);
      }
      for (const q of [...level.stations, ...level.props, ...serviceSites(level)])
        expect(Math.hypot(q.x - p.x, q.z - p.z), machine.name).toBeGreaterThan(1.6);
    }
    const rig = createShiftMachines(spots, mat);
    expect(rig.meshes).toHaveLength(2);
    const drive = rig.meshes[1];
    const pose = () => Array.from(drive.instanceMatrix.array);
    const initial = pose();
    rig.update(1, false);
    expect(pose()).not.toEqual(initial);
    rig.update(3, true);
    expect(pose()).toEqual(initial);
    const version = drive.instanceMatrix.version;
    rig.update(5, true);
    expect(drive.instanceMatrix.version).toBe(version);
    rig.update(5, true, (x, z) => (x === spots[0]?.x && z === spots[0]?.z ? 0.35 : 4));
    expect(rig.meshes.map((m) => m.count)).toEqual([2, 2]);
    rig.update(6, true);
    expect(rig.meshes.map((m) => m.count)).toEqual([3, 3]);
    expect(pose()).toEqual(initial);
    for (const mesh of rig.meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }
  mat.dispose();
});
