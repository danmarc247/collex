/** Spec outpost-operators: no lamp hides the people at shop, bench and records desk. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { CAMERA } from '../../../src/game/camera';
import { operatorPlace } from '../../../src/game/game/reviewPeople';
import { createFixtures } from '../../../src/game/view/level/lights/fixturesView';
import { worldToHex } from '../../../src/sim/core';
import { buildHub } from '../../../src/sim/level/hub';
import { operatorRoutes } from '../../../src/sim/level/hubs/npcRoutes';
import { type Level, type LevelLight, Tile } from '../../../src/sim/level/schema';

const POSTS = [0, 1, 2, 3, 4].flatMap((depth) =>
  (['merchant', 'gaffer', 'supervisor'] as const).map((kind) => ({ depth, kind })),
);
/** How far before the station the hero stands in a talk, in metres. */
const TALK = [0.8, 1.6, 2.4];
/** From the knees to the crown, and as wide as the shoulders. */
const HEIGHTS = [0.5, 0.8, 1.1, 1.4, 1.7];
const SIDES = [-0.25, 0, 0.25];
/** Height of a head with a load on it, and half the width of a person, in metres. */
const HEAD = 2.1;
const SHOULDER = 0.3;

function postOf(level: Level, kind: (typeof POSTS)[number]['kind']) {
  const station = level.stations.find((s) => s.kind === kind);
  const who = station && operatorPlace({ level } as Parameters<typeof operatorPlace>[0], kind);
  if (!station || !who) throw Error(`no ${kind}`);
  return { station, who };
}

/** Share of the person that the lamps of a level hide from the camera of the game while the hero talks to them. */
function hidden(level: Level, kind: (typeof POSTS)[number]['kind'], lights: readonly LevelLight[]): number {
  const { station, who } = postOf(level, kind);
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const fixtures = createFixtures({ ...level, lights: [...lights] }, material, material);
  for (const mesh of fixtures.meshes) {
    mesh.material = material;
    mesh.updateMatrixWorld(true);
  }
  const ray = new THREE.Raycaster();
  const turn = (station.rot * Math.PI) / 2;
  const [flat, high] = [Math.cos(CAMERA.pitch) * CAMERA.distance, Math.sin(CAMERA.pitch) * CAMERA.distance];
  const [sin, cos] = [Math.sin(CAMERA.azimuth), Math.cos(CAMERA.azimuth)];
  let [rays, stopped] = [0, 0];
  for (const far of TALK) {
    const eye = new THREE.Vector3(
      station.x + Math.sin(turn) * far + sin * flat,
      CAMERA.lookAtY + high,
      station.z + Math.cos(turn) * far + cos * flat,
    );
    for (const y of HEIGHTS)
      for (const side of SIDES) {
        const from = new THREE.Vector3(who.x + cos * side, y, who.z - sin * side);
        const way = eye.clone().sub(from);
        ray.far = way.length();
        ray.set(from, way.normalize());
        rays++;
        if (ray.intersectObjects(fixtures.meshes, false).length > 0) stopped++;
      }
  }
  fixtures.dispose();
  material.dispose();
  return stopped / rays;
}

describe('Nobody works behind a lamp', () => {
  test.each(POSTS)('outpost $depth, $kind: the camera sees the whole person', ({ depth, kind }) => {
    const level = buildHub(7, depth);
    expect(hidden(level, kind, level.lights)).toBe(0);
  });

  test('a lamp two rows before the station would be found', () => {
    const level = buildHub(7, 3);
    const { station } = postOf(level, 'supervisor');
    const lamp = level.lights.find((l) => l.kind === 'flood');
    if (!lamp) throw Error('no lamp');
    expect(hidden(level, 'supervisor', [{ ...lamp, x: station.x, z: station.z + 1.87 }])).toBeGreaterThan(
      0.2,
    );
  });

  test.each(POSTS)('outpost $depth, $kind: a lamp still lights the post', ({ depth, kind }) => {
    const level = buildHub(7, depth);
    const { station, who } = postOf(level, kind);
    const near = (at: { x: number; z: number }) =>
      Math.min(...level.lights.map((l) => Math.hypot(l.x - at.x, l.z - at.z) / l.radius));
    expect(near(who)).toBeLessThan(0.6);
    expect(near(station)).toBeLessThan(0.6);
  });

  test.each([0, 1, 2, 3, 4])('outpost %i: no lamp stands in the way of the crew', (depth) => {
    const level = buildHub(7, depth);
    const material = new THREE.MeshBasicMaterial();
    const corner = new THREE.Vector3();
    const walks = Object.entries(operatorRoutes(level)).flatMap(([who, { home, walk }]) =>
      walk.map((to, i) => {
        const from = walk[i - 1] ?? home;
        return {
          who,
          line: new THREE.Line3(new THREE.Vector3(from.x, 0, from.z), new THREE.Vector3(to.x, 0, to.z)),
        };
      }),
    );
    for (const lamp of level.lights) {
      const { col, row } = worldToHex(lamp.x, lamp.z);
      expect(level.tiles[row * level.w + col], `${lamp.kind} at ${col}, ${row}`).toBe(Tile.FLOOR);
      const fixtures = createFixtures({ ...level, lights: [lamp] }, material, material);
      for (const mesh of fixtures.meshes as THREE.InstancedMesh[]) {
        const place = new THREE.Matrix4();
        mesh.getMatrixAt(0, place);
        const at = mesh.geometry.getAttribute('position');
        for (const { who, line } of walks) {
          let gap = Infinity;
          for (let i = 0; i < at.count; i++) {
            corner.fromBufferAttribute(at, i).applyMatrix4(place);
            // What hangs above the head is in nobody's way.
            if (corner.y > HEAD) continue;
            corner.y = 0;
            gap = Math.min(
              gap,
              line.closestPointToPoint(corner, true, new THREE.Vector3()).distanceTo(corner),
            );
          }
          expect(gap, `${who} and ${lamp.kind} at ${col}, ${row}`).toBeGreaterThan(SHOULDER);
        }
      }
      fixtures.dispose();
    }
    material.dispose();
  });
});
