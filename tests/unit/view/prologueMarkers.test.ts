import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { castModel } from '../../../src/game/view/actors/foundry';
import { createPrologueMarkers, prologueBands } from '../../../src/game/view/level/prologueMarkers';
import { worldToHex } from '../../../src/sim/core';
import { Tile } from '../../../src/sim/level';
import { buildPrologueCorridorLevel, prologuePlacesReached } from '../../../src/sim/level/prologueCorridor';

test('route markings frame a clear walking lane and point forward at each seam, including the south turn', () => {
  const parent = new THREE.Group();
  const markers = createPrologueMarkers(parent, buildPrologueCorridorLevel());
  try {
    expect(markers.drawCallCount).toBeLessThanOrEqual(3);
    const { thresholds } = markers;
    thresholds.geometry.computeBoundingBox();
    const plate = thresholds.geometry.boundingBox;
    if (!plate) throw new Error('Missing floor marker bounds');
    const matrix = new THREE.Matrix4();
    const bands = prologueBands();
    expect(thresholds.count).toBeLessThanOrEqual(18);
    for (const [step, band] of bands.entries()) {
      expect(prologuePlacesReached(band)).toBe(step + 1);
      const local = new THREE.Matrix4().makeRotationY(band.yaw).setPosition(band.x, 0, band.z).invert();
      const bounds = [];
      for (let i = 0; i < thresholds.count; i++) {
        thresholds.getMatrixAt(i, matrix);
        const box = plate.clone().applyMatrix4(matrix.premultiply(local));
        if (box.min.x < -1 || box.max.x > 1 || box.min.z < -2.01 || box.max.z > 2.01) continue;
        expect(box.max.z <= -0.55 || box.min.z >= 0.55).toBe(true);
        bounds.push(box);
      }
      for (const side of [-1, 1]) {
        const half = bounds.filter((b) => Math.sign(b.min.z) === side);
        expect(half.some((b) => b.max.x > 0.4)).toBe(true);
        expect(half.some((b) => Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) > 1.95)).toBe(true);
      }
    }
  } finally {
    markers.dispose();
  }
});

test('all floor markings stay on open tiles and the final arrow stops clear of the raised exit deck', () => {
  const level = buildPrologueCorridorLevel();
  const markers = createPrologueMarkers(new THREE.Group(), level);
  const gate = castModel('station_exit');
  try {
    const station = level.stations.find((s) => s.kind === 'exit');
    if (!station) throw new Error('Missing prologue exit');
    gate.computeBoundingBox();
    const deck = gate.boundingBox;
    if (!deck) throw new Error('Missing gate bounds');
    deck.applyMatrix4(
      new THREE.Matrix4().makeRotationY((station.rot * Math.PI) / 2).setPosition(station.x, 0, station.z),
    );
    const matrix = new THREE.Matrix4();
    const vertex = new THREE.Vector3();
    let lastX = -Infinity;
    for (const mesh of [markers.thresholds, markers.chevrons]) {
      const positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        for (let j = 0; j < positions.count; j++) {
          vertex.fromBufferAttribute(positions, j).applyMatrix4(matrix);
          const { col, row } = worldToHex(vertex.x, vertex.z);
          expect(level.tiles[row * level.w + col]).toBe(Tile.FLOOR);
          if (mesh === markers.chevrons) lastX = Math.max(lastX, vertex.x);
        }
      }
    }
    expect(lastX).toBeLessThan(deck.min.x);
    expect(prologuePlacesReached({ x: lastX, z: level.exit.z })).toBe(3);
  } finally {
    markers.dispose();
    gate.dispose();
  }
});
