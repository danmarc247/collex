/// <reference types="vite/client" />
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { fileOrigins } from '../../assets-src/modelOrigins';
import { loadPropModel } from '../../src/engine/assets/loader';
import { loadMergedLandmarkTemplate } from '../../src/game/view/level/stations/landmarkAnchor';
import { landmarkHeight } from '../../src/game/view/level/stations/landmarkHeight';
import { loadHubOperatorTemplate } from '../../src/game/view/level/stations/operatorModel';
import {
  type HubOperatorGlbId,
  type HubStationGlbId,
  loadHubStationTemplate,
} from '../../src/game/view/level/stations/stationModels';

/**
 * Files store compact numbers for -1 to 1, which wrap when a loader scales them carelessly. So every
 * model must come out of the game's loaders in the proportions it has in its file.
 */
const names = (files: Record<string, unknown>) =>
  Object.keys(files).map((f) => (f.split('/').pop() ?? '').replace('.glb', ''));
const LANDMARKS = names(import.meta.glob('/public/assets/landmarks/*.glb', { query: '?url' }));
const PROPS = names(import.meta.glob('/public/assets/props/*.glb', { query: '?url' }));
const STATIONS = PROPS.filter((n) => n.startsWith('grit_station_')) as HubStationGlbId[];
const OPERATORS = names(
  import.meta.glob('/public/assets/characters/op_*.glb', { query: '?url' }),
) as HubOperatorGlbId[];

const reader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Size of a model as its file states it, without writing to its geometry. */
async function sizeInFile(path: string): Promise<THREE.Vector3> {
  const { scene } = await reader.loadAsync(path);
  scene.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(scene, true).getSize(new THREE.Vector3());
}

function sizeOf(...geometries: THREE.BufferGeometry[]): THREE.Vector3 {
  const box = new THREE.Box3();
  for (const g of geometries) {
    g.computeBoundingBox();
    box.union(g.boundingBox as THREE.Box3);
  }
  return box.getSize(new THREE.Vector3());
}

function expectSize(got: THREE.Vector3, want: THREE.Vector3): void {
  for (const axis of ['x', 'y', 'z'] as const) {
    expect(Math.abs(got[axis] - want[axis]), `${axis}: ${got[axis]} for ${want[axis]}`).toBeLessThan(
      0.01 + want[axis] * 0.01,
    );
  }
}

describe('models keep the shape of their files', () => {
  test('there are files to check', () => {
    expect(LANDMARKS.length).toBeGreaterThan(30);
    const listed = fileOrigins.map(([name]) => name).filter((name) => /^props\/.*\.glb$/.test(name));
    expect(PROPS.map((name) => `props/${name}.glb`).sort()).toEqual(listed.sort());
    expect(STATIONS).toHaveLength(4);
    expect(OPERATORS).toHaveLength(5);
  });

  test.each(LANDMARKS)('landmark %s', async (name) => {
    const path = `/assets/landmarks/${name}.glb`;
    const want = await sizeInFile(path);
    const got = await loadMergedLandmarkTemplate(path);
    if (!got) throw new Error('not loaded');
    expectSize(sizeOf(got.geometry), want.multiplyScalar(landmarkHeight(path) / want.y));
  });

  test.each(PROPS)('prop %s', async (name) => {
    const want = await sizeInFile(`/assets/props/${name}.glb`);
    const height = Math.max(want.y, 0.1);
    const got = await loadPropModel(name, height);
    if (!got) throw new Error('not loaded');
    expectSize(sizeOf(got.geometry), want);
  });

  test.each(STATIONS)('outpost station %s', async (name) => {
    const want = await sizeInFile(`/assets/props/${name}.glb`);
    const got = await loadHubStationTemplate(name);
    if (!got) throw new Error('not loaded');
    expectSize(sizeOf(got.geometry), want);
  });

  test.each(OPERATORS)('outpost operator %s', async (name) => {
    const want = await sizeInFile(`/assets/characters/${name}.glb`);
    const got = await loadHubOperatorTemplate(name);
    if (!got) throw new Error('not loaded');
    expectSize(sizeOf(got.geometry), want);
  });
});
