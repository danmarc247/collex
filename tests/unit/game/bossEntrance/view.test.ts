import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { CAMERA } from '../../../../src/game/camera';
import { bossEntrances } from '../../../../src/game/game/bossEntrance/entrances';
import {
  bodyShare,
  type CloseView,
  chooseView,
  eyeOf,
  lineIsOpen,
  mixView,
} from '../../../../src/game/game/bossEntrance/view';
import { drawnBossHeight } from '../../../../src/game/view/actors/bossSpecs';
import { hexToWorld } from '../../../../src/sim/core';
import { LevelBuilder } from '../../../../src/sim/level';
import { Surface } from '../../../../src/sim/level/schema';

/** A room of `w` x `h` cells with walls around it, and its middle in metres. */
function room(w: number, h: number) {
  const b = new LevelBuilder(w + 2, h + 2);
  b.fillRect({ x: 1, y: 1, w, h }, Surface.ASPHALT);
  b.enclose();
  const level = b.toLevel('reference', 7, 0, { x: 0, z: 0 }, { x: 0, z: 0 });
  return { level, middle: hexToWorld(1 + w / 2, 1 + h / 2) };
}
const play: CloseView = { x: 0, y: 0.9, z: 0, azimuth: CAMERA.azimuth, pitch: CAMERA.pitch, distance: 15.5 };

/** Picture heights of foot and head, -1 at the lower and 1 at the upper edge. */
function shown(view: CloseView, at: { x: number; z: number }, height: number) {
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, CAMERA.near, CAMERA.far);
  const eye = eyeOf(view);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(view.x, view.y, view.z);
  camera.updateMatrixWorld();
  const y = (h: number) => new THREE.Vector3(at.x, h, at.z).project(camera).y;
  return { foot: y(0), head: y(height) };
}

describe('close view of a boss', () => {
  test('every boss fills 45 to 85 % of the picture height, with its head in the upper part', () => {
    const { level, middle } = room(24, 24);
    for (const entrance of bossEntrances) {
      const height = drawnBossHeight(entrance.body, false);
      const view = chooseView({
        level,
        boss: { ...middle, facing: 0, height },
        play,
        bystanders: [],
        shot: entrance.shot,
      });
      const { foot, head } = shown(view, middle, height);
      const share = (head - foot) / 2;
      expect(share, entrance.name).toBeGreaterThanOrEqual(0.45);
      expect(share, entrance.name).toBeLessThanOrEqual(0.85);
      expect(bodyShare(view, height), entrance.name).toBeCloseTo(share, 1);
      // The name stands in the lowest 34 % (bossName.css); the upper third of the body stays free of it.
      expect(head - (head - foot) / 3, entrance.name).toBeGreaterThan(-1 + 2 * 0.34);
      expect(head, entrance.name).toBeLessThan(0.97);
    }
  });

  // Scenario: Behind a wall
  test('takes another direction when a wall stands in the usual one', () => {
    const { level, middle } = room(24, 24);
    const boss = { ...middle, facing: 0.4, height: 3.6 };
    const shot = bossEntrances[0]?.shot as (typeof bossEntrances)[number]['shot'];
    const usual = chooseView({ level, boss, play, bystanders: [], shot });
    const eye = eyeOf(usual);
    const blocked = structuredClone(level);
    // A block of wall half way between the usual camera and the boss.
    const wall = { x: (eye.x + middle.x) / 2, z: (eye.z + middle.z) / 2 };
    for (let row = 0; row < blocked.h; row++)
      for (let col = 0; col < blocked.w; col++) {
        const at = hexToWorld(col, row);
        if (Math.hypot(at.x - wall.x, at.z - wall.z) < 1.1) blocked.tiles[row * blocked.w + col] = 2;
      }
    expect(lineIsOpen(blocked, eye, middle)).toBe(false);
    const other = chooseView({ level: blocked, boss, play, bystanders: [], shot });
    expect(other.azimuth).not.toBeCloseTo(usual.azimuth, 2);
    expect(lineIsOpen(blocked, eyeOf(other), middle)).toBe(true);
  });

  test('nobody stands between camera and boss when there is another way', () => {
    const { level, middle } = room(24, 24);
    const boss = { ...middle, facing: 0.4, height: 3.6 };
    const shot = bossEntrances[0]?.shot as (typeof bossEntrances)[number]['shot'];
    const usual = eyeOf(chooseView({ level, boss, play, bystanders: [], shot }));
    const hero = { x: (usual.x + middle.x) / 2, z: (usual.z + middle.z) / 2 };
    const other = eyeOf(chooseView({ level, boss, play, bystanders: [hero], shot }));
    expect(Math.hypot(other.x - usual.x, other.z - usual.z)).toBeGreaterThan(1);
  });

  test('the way in starts at the play camera, ends at the close view and turns the short way', () => {
    const close: CloseView = { x: 4, y: 1.8, z: 2, azimuth: -2.9, pitch: 0.1, distance: 5 };
    const from = { ...play, azimuth: 2.9 };
    expect(mixView(from, close, 0)).toEqual(from);
    const end = mixView(from, close, 1);
    expect(Math.sin(end.azimuth)).toBeCloseTo(Math.sin(close.azimuth));
    expect(end.distance).toBeCloseTo(close.distance);
    expect(Math.abs(mixView(from, close, 0.5).azimuth - 2.9)).toBeLessThan(0.5);
  });
});
