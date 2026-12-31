import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { Drones } from '../../../../src/game/view/actors/drones';
import { DecalBatch } from '../../../../src/game/view/fx/decals';
import { WallOutlines } from '../../../../src/game/view/wallVisibility/outlines';
import { worldToHex } from '../../../../src/sim/core';
import { cellIndex, Tile } from '../../../../src/sim/level';
import { Enemy, Position, PrevPosition } from '../../../../src/sim/world/traits';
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
  const outlines = new WallOutlines(group, {
    batches: { shape: () => undefined },
    droneGeometry: drones.mesh.geometry,
    markers,
    bossLines: [],
  });
  function draw(distance = 11) {
    const focus = { x: x - distance, z };
    outlines.begin(sim.level, eye);
    drones.update(sim, 0.5, 1, focus.x, focus.z, 40, outlines);
    outlines.finish(sim, []);
    return group.getObjectByName('enemies_behind_wall') as THREE.InstancedMesh | undefined;
  }
  try {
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
    hidden = 0.5;
    expect(draw()?.count).toBe(0);
  } finally {
    outlines.dispose();
    markers.dispose();
    drones.dispose();
    sim.world.destroy();
  }
});

test('only a wall across the torso triggers the player silhouette', () => {
  const sim = galleryArena();
  const group = new THREE.Group();
  const markers = new DecalBatch(2, false, 'test');
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  const outlines = new WallOutlines(group, {
    batches: { shape: () => undefined },
    droneGeometry: mesh.geometry,
    markers,
    bossLines: [],
  });
  const { x, z } = playerPos(sim);
  const wall = worldToHex(x + 1.6, z);
  sim.level.tiles[cellIndex(sim.level, wall.col, wall.row)] = Tile.WALL;
  const eye = new THREE.Vector3(x + 10, 6, z);
  const actor = {
    type: 'player',
    ent: 0,
    corpse: false,
    onScreen: true,
    dist2: 0,
    x,
    z,
    rig: { mesh },
    heroVisual: { mesh },
  };
  try {
    outlines.begin(sim.level, eye, { x, z });
    outlines.finish(sim, [actor]);
    const silhouette = mesh.getObjectByName('behind-wall');
    expect(silhouette?.visible).toBe(false);
    outlines.begin(sim.level, eye, { x, z: z + 10 });
    outlines.finish(sim, [actor]);
    expect(silhouette?.visible).toBe(true);
  } finally {
    outlines.dispose();
    markers.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
    sim.world.destroy();
  }
});
