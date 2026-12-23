import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { Drones } from '../../../../src/game/view/actors/drones';
import { DecalBatch } from '../../../../src/game/view/fx/decals';
import { setWallVisibility, wallVisibility } from '../../../../src/game/view/wallVisibility/mode';
import { createWallOutlines } from '../../../../src/game/view/wallVisibility/outlines';
import { worldToHex } from '../../../../src/sim/hex';
import { cellIndex, Tile } from '../../../../src/sim/level';
import { Enemy, Position, PrevPosition } from '../../../../src/sim/traits';
import { foeInSight, galleryArena, playerPos } from '../../fx/sectors/arena';

test('drone silhouettes follow the live pose and never reveal sleeping, distant or fading drones', () => {
  const sim = galleryArena();
  const drone = foeInSight(sim, 'drone', 11);
  const p = playerPos(sim);
  const { x, z } = drone.get(Position) ?? p;
  const eye = new THREE.Vector3(x + 10, 6, z);
  const wall = worldToHex(x + 1, z);
  sim.level.tiles[cellIndex(sim.level, wall.col, wall.row)] = Tile.WALL;
  const group = new THREE.Group();
  let hidden = 0;
  const drones = new Drones(4, { hidden: () => hidden });
  const markers = new DecalBatch(2, false, 'test');
  const outlines = createWallOutlines(group, { shape: () => undefined }, drones.mesh.geometry, markers);
  const prior = wallVisibility();
  function draw(distance = 11) {
    const focus = { x: x - distance, z };
    const behind = outlines.begin(sim.level, eye);
    drones.update(sim, 0.5, 1, focus.x, focus.z, 40, behind);
    behind?.finish(sim, []);
    return group.getObjectByName('enemies_behind_wall') as THREE.InstancedMesh | undefined;
  }
  try {
    setWallVisibility('outline');
    drone.set(Enemy, { awake: true });
    expect(draw(18)?.count).toBe(1);
    hidden = 0.01;
    expect(draw()?.count).toBe(0);
    hidden = 0;
    drone.set(Enemy, { awake: false });
    expect(draw()?.count).toBe(0);
    drone.set(Enemy, { awake: true });
    expect(draw(18.01)?.count).toBe(0);
    drone.set(PrevPosition, { x: x - 0.4, z });
    expect(draw(18.1)?.count).toBe(1);
    setWallVisibility('solid');
    expect(draw()).toBeUndefined();
    setWallVisibility('outline');
    hidden = 0.5;
    expect(draw()?.count).toBe(0);
  } finally {
    setWallVisibility(prior);
    outlines.dispose();
    markers.dispose();
    drones.dispose();
    sim.world.destroy();
  }
});
