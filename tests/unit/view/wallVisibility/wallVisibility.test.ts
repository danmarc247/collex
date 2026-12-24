import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { CAMERA } from '../../../../src/game/camera';
import { wallHeight } from '../../../../src/game/view/level/walls/wallGeometry';
import { BodyBlobs } from '../../../../src/game/view/wallVisibility/bodyBlobs';
import { mayShow, SEEN } from '../../../../src/game/view/wallVisibility/outlines';
import { isBehindWall } from '../../../../src/game/view/wallVisibility/sight';
import { hexToWorld } from '../../../../src/sim/core';
import { buildLevel, type Level, Tile } from '../../../../src/sim/level';

const flat = Math.cos(CAMERA.pitch) * CAMERA.distance;
const dirX = Math.sin(CAMERA.azimuth);
const dirZ = Math.cos(CAMERA.azimuth);
const eyeOver = (x: number, z: number) => ({
  x: x + dirX * flat,
  y: Math.sin(CAMERA.pitch) * CAMERA.distance,
  z: z + dirZ * flat,
});
const BODY = [0.2, 0.6, 1, 1.4, 1.8];

/** Share of the walkable cells (every third) on which the whole body is out of sight. */
function hiddenShare(level: Level): number {
  const top = wallHeight(level, 0, 0);
  let all = 0;
  let hidden = 0;
  for (let i = 0; i < level.tiles.length; i += 3) {
    if (level.tiles[i] !== Tile.FLOOR) continue;
    const p = hexToWorld(i % level.w, Math.floor(i / level.w));
    all++;
    if (BODY.every((y) => isBehindWall(level, top, eyeOver(p.x, p.z), p.x, y, p.z))) hidden++;
  }
  return hidden / all;
}

describe('wall visibility', () => {
  it('is needed: walls hide the whole player on some cells', () => {
    expect(hiddenShare(buildLevel('tenement', 7, 1, 'corroded_noir'))).toBeGreaterThan(0.05);
  });

  it('does not reveal enemies that sleep, are far away or are cloaked', () => {
    expect(mayShow(true, 4)).toBe(true);
    expect(mayShow(false, 4)).toBe(false);
    expect(mayShow(true, 4, 0.2)).toBe(false);
    expect(mayShow(true, (SEEN + 1) ** 2)).toBe(false);
  });

  it.each([false, true])('draws 50 covered enemies in one call (compact %s)', (compact) => {
    const blobs = new BodyBlobs(new THREE.MeshBasicNodeMaterial(), compact);
    if (compact) expect(blobs.mesh.geometry.index?.count).toBeLessThanOrEqual(12 * 3);
    const part = new THREE.BoxGeometry(0.4, 0.2, 0.1).translate(1, 0, 0);
    const world = new THREE.Matrix4().makeTranslation(5, 0, 0);
    for (let i = 0; i < 50 * 14; i++) blobs.push(part, world, null);
    blobs.end();
    expect(blobs.mesh.count).toBe(700);
    const m = new THREE.Matrix4();
    blobs.mesh.getMatrixAt(0, m);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    const size = new THREE.Vector3().setFromMatrixScale(m);
    expect(at.x).toBeCloseTo(6);
    expect(size.x).toBeCloseTo(0.2);
    expect(size.y).toBeCloseTo(0.1);
  });
});
