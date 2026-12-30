/** Loose parts on the floor (`ground-litter`) as the graphics card draws them. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createLevelView } from '../../src/game/view/level';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import { createFloorLitter } from '../../src/game/view/level/litter';
import { TIER } from '../../src/game/view/level/tuning';
import type { ViewContext } from '../../src/game/view/types';
import { destroySim } from '../../src/sim/create';
import { zoneSim } from '../unit/view/litter/zoneSims';

const SIZE = 256;
let renderer: THREE.WebGPURenderer;
const target = new THREE.RenderTarget(SIZE, SIZE);

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
});
afterAll(() => {
  target.dispose();
  renderer.dispose();
});

/** Mean lightness and the number of pixels that differ from the bare floor. */
async function look(scene: THREE.Scene, camera: THREE.Camera) {
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const { drawCalls, triangles } = renderer.info.render;
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE);
  renderer.setRenderTarget(null);
  return { drawCalls, triangles, pixels };
}

// Scenario: Cost
test('a corner of a forge shows its parts and their shade in at most four draw calls', async () => {
  const sim = zoneSim('ferrofluid_forge');
  const view = createFloorLitter(
    sim,
    'ferrofluid_forge',
    ZONE_PALETTES.ferrofluid_forge,
    TIER.mid.looseParts,
  );
  if (!view) throw new Error('Missing litter');
  const scene = new THREE.Scene();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
    new THREE.MeshStandardNodeMaterial({ color: 0xb0b0b0, roughness: 1 }),
  );
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(-1, 3, -1);
  scene.add(floor, sun, new THREE.AmbientLight(0xffffff, 1));
  // Straight down on the fullest part of the first mesh.
  const first = view.meshes[0] as THREE.InstancedMesh;
  const m = new THREE.Matrix4();
  first.getMatrixAt(0, m);
  const [x, z] = [m.elements[12] as number, m.elements[14] as number];
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 20);
  camera.position.set(x, 10, z);
  camera.lookAt(x, 0, z);
  camera.updateMatrixWorld(true);
  const bare = await look(scene, camera);
  for (const mesh of view.meshes) scene.add(mesh);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    camera.coordinateSystem,
  );
  view.cull(frustum);
  const strewn = await look(scene, camera);
  try {
    expect(strewn.drawCalls - bare.drawCalls).toBeGreaterThan(1);
    expect(strewn.drawCalls - bare.drawCalls).toBeLessThanOrEqual(4);
    expect(strewn.triangles - bare.triangles).toBe(view.triangles);
    let darker = 0;
    let lighter = 0;
    for (let i = 0; i < SIZE * SIZE * 4; i += 4) {
      const change = (strewn.pixels[i + 1] as number) - (bare.pixels[i + 1] as number);
      if (change < -8) darker++;
      if (change > 8) lighter++;
    }
    expect(darker).toBeGreaterThan(60);
    // Matt and dark: nothing on the floor shines.
    expect(lighter).toBe(0);
  } finally {
    view.dispose();
    floor.geometry.dispose();
    floor.material.dispose();
    destroySim(sim);
  }
}, 30_000);

test('the level view strews the parts on mid quality and leaves the floor bare on the two lowest', async () => {
  const names = async (tier: 'low' | 'mid') => {
    const sim = zoneSim('corroded_noir');
    const ctx: ViewContext = {
      renderer,
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(50, 1, 0.5, 120),
      quality: QUALITY[tier],
      testMode: true,
      reducedMotion: false,
    };
    const view = createLevelView(ctx, sim);
    await view.ready;
    const found: string[] = [];
    view.group.traverse((o) => {
      if (o.name.startsWith('litter-')) found.push(o.name);
    });
    view.dispose();
    destroySim(sim);
    return found.sort();
  };
  expect(await names('low')).toEqual([]);
  expect(await names('mid')).toEqual(['litter-cable_end', 'litter-cup', 'litter-shade', 'litter-tile_shard']);
}, 60_000);
