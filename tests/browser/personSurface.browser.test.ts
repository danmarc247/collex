/** openspec: art-direction-overhaul, outpost-operators. The cloth of the people in the colours of a Sector. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createPersonMaterial, DYE } from '../../src/game/view/actors/people/personSurface';
import { PIECE } from '../../src/game/view/actors/pieceSurface';
import { STATION_PALETTES } from '../../src/game/view/level/stations/stationPalette';

let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true, antialias: false });
  await renderer.init();
});
afterAll(() => renderer.dispose());

// At the rim of a triangle the card reads a colour just outside of its corners, which may lie below black.
test.each([-0.01, 0, 0.2])('cloth of brightness %f gives a finite colour', async (level) => {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const fill = (name: string, size: number, value: number) =>
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(4 * size).fill(value), size));
  fill(PIECE.color, 3, level);
  fill(PIECE.finish, 3, 0);
  for (let i = 0; i < 4; i++) geometry.getAttribute(PIECE.finish).setXYZ(i, 0.8, 0, 0);
  fill(DYE, 1, 1);
  const material = createPersonMaterial(STATION_PALETTES.hub_gallery);
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, material), new THREE.HemisphereLight(0xffffff, 0xffffff, 1));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const target = new THREE.RenderTarget(8, 8, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  await renderer.compileAsync(scene, camera);
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 8, 8);
  const colours = [...pixels].filter((_, i) => i % 4 < 3);
  expect(colours.every((v) => Number.isFinite(v) && v >= 0 && v < 4)).toBe(true);
  target.dispose();
  geometry.dispose();
  material.dispose();
});
