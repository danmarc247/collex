/** Things that look alike share one shader program, whatever their number or width. */
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createAnimatedMeshLine } from '../../src/game/view/fx/meshLines';
import { instanceCapacity } from '../../src/game/view/instanceCapacity';
import { neonEnvironment } from '../../src/game/view/level/atmosphere/environment';
import { createFixtures } from '../../src/game/view/level/lights/fixturesView';
import { createProps } from '../../src/game/view/level/props/propsView';

let renderer: THREE.WebGPURenderer;
const sources = new Set<string>();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
camera.position.set(0, 3, 12);

beforeEach(async () => {
  sources.clear();
  renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
  renderer.setSize(16, 16, false);
  const gl = (renderer.backend as unknown as { gl: WebGL2RenderingContext }).gl;
  const source = gl.shaderSource.bind(gl);
  gl.shaderSource = (shader, text) => {
    sources.add(text);
    source(shader, text);
  };
});
afterEach(() => renderer.dispose());

function draw(...things: THREE.Object3D[]): number {
  const before = sources.size;
  const scene = new THREE.Scene();
  scene.add(...things);
  renderer.render(scene, camera);
  return sources.size - before;
}

const lights = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ kind: 'tube', x: i % 5, y: 2, z: 0, rot: 0, color: 0xffffff }));

// Scenario: Another number of the same thing
test('lamps: another number of them needs no new shader, and all are drawn', () => {
  const material = new THREE.MeshBasicNodeMaterial();
  const make = (n: number) =>
    createFixtures(
      { lights: lights(n) } as unknown as Parameters<typeof createFixtures>[0],
      material,
      material,
    );
  const five = make(5);
  const nine = make(9);
  expect((nine.meshes[0] as THREE.InstancedMesh).count).toBe(9);
  expect(draw(...five.meshes)).toBeGreaterThan(0);
  expect(draw(...nine.meshes)).toBe(0);
});

// Scenario: Another number of the same thing
test('warning lines: another width needs no new shader', () => {
  const make = (linewidth: number) =>
    createAnimatedMeshLine([0, 0, 0, 2, 0, 0], { linewidth, worldUnits: true, name: 'ribbon' }).line;
  expect(draw(make(0.05))).toBeGreaterThan(0);
  expect(draw(make(0.12))).toBe(0);
});

// Scenario: Another number of the same thing
test('crates: another number of them needs no new shader', () => {
  const material = new THREE.MeshStandardNodeMaterial();
  const make = (n: number) =>
    createProps(
      {
        props: Array.from({ length: n }, (_, i) => ({ kind: 'crate', x: (i % 5) - 2, z: 0, rot: 0 })),
      } as unknown as Parameters<typeof createProps>[0],
      material,
    );
  const three = make(3);
  const seven = make(7);
  expect(draw(...three.meshes)).toBeGreaterThan(0);
  expect(draw(...seven.meshes)).toBe(0);
});

test('the neon environment is made once per renderer', () => {
  expect(neonEnvironment(renderer)).toBe(neonEnvironment(renderer));
});

test('capacities are powers of two up to the uniform buffer limit', () => {
  expect([0, 1, 16, 17, 200, 256, 1000, 1025].map(instanceCapacity)).toEqual([
    16, 16, 16, 32, 256, 256, 1024, 1025,
  ]);
});
