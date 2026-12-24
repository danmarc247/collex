import { color } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createShaderKeeper } from '../../src/engine/shaderKeeper';

let renderer: THREE.WebGPURenderer;
let links = 0;
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
camera.position.z = 3;

beforeEach(async () => {
  renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
  renderer.setSize(16, 16, false);
  const gl = (renderer.backend as unknown as { gl: WebGL2RenderingContext }).gl;
  const link = gl.linkProgram.bind(gl);
  links = 0;
  gl.linkProgram = (program) => {
    links++;
    link(program);
  };
});
afterEach(() => renderer.dispose());

/** A place: its own materials, drawn once, then thrown away. */
function visit(tints: number[], keep: () => void): number {
  const before = links;
  const scene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry();
  const materials = tints.map((n) => {
    const m = new THREE.MeshBasicNodeMaterial();
    // A different sum each, so that each has a source of its own.
    let node = color(0x101010).mul(1);
    for (let i = 0; i < n; i++) node = node.add(0.1) as typeof node;
    m.colorNode = node;
    scene.add(new THREE.Mesh(geometry, m));
    return m;
  });
  renderer.render(scene, camera);
  keep();
  for (const m of materials) m.dispose();
  geometry.dispose();
  return links - before;
}

// Scenario: Return to a place
test('a place entered again compiles nothing', () => {
  const keeper = createShaderKeeper(renderer);
  expect(visit([1, 2], keeper.keep)).toBeGreaterThanOrEqual(2);
  expect(visit([3], keeper.keep)).toBeGreaterThanOrEqual(1);
  expect(visit([1, 2], keeper.keep)).toBe(0);
  expect(visit([3], keeper.keep)).toBe(0);
});

test('without the keeper the same place compiles again', () => {
  visit([1, 2], () => {});
  expect(visit([1, 2], () => {})).toBeGreaterThanOrEqual(2);
});

test('above the limit the shaders unused longest go first', () => {
  const keeper = createShaderKeeper(renderer, 3);
  visit([1], keeper.keep);
  visit([2], keeper.keep);
  visit([3], keeper.keep);
  visit([4], keeper.keep);
  visit([5], keeper.keep);
  expect(keeper.size).toBeLessThanOrEqual(3);
  expect(visit([5], keeper.keep)).toBe(0);
  expect(visit([1], keeper.keep)).toBeGreaterThanOrEqual(1);
});
