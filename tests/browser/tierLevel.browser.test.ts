import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY, type TierName } from '../../src/engine/quality';
import { createLevelView } from '../../src/game/view/level';
import type { ViewContext } from '../../src/game/view/types';
import { createSim, destroySim } from '../../src/sim/create';

let renderer: THREE.WebGPURenderer;

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
});
afterAll(() => renderer.dispose());

/** The foundry has floor enough for every steam vent. Instances of each weather and air layer of a level built on `tier`; 0 where the layer is absent. */
async function layers(tier: TierName, scene: 'foundry' | 'hub' = 'foundry') {
  const sim = createSim({ scene, seed: 7 });
  const ctx: ViewContext = {
    renderer,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    quality: QUALITY[tier],
    testMode: true,
    reducedMotion: false,
  };
  const view = createLevelView(ctx, sim);
  try {
    await view.ready;
    const count = (name: string) => {
      const mesh = view.group.getObjectByName(name) as THREE.Mesh | undefined;
      // Four corners to a quad.
      return mesh ? (mesh.geometry.getAttribute('position')?.count ?? 0) / 4 : 0;
    };
    return {
      splashes: count('splashes'),
      motes: count('dust-motes'),
      // Ten puffs rise from each vent.
      vents: count('steam') / 10,
      litter: count('litter'),
      rain: count('rain'),
    };
  } finally {
    view.dispose();
    destroySim(sim);
  }
}

test('Minimal is bare', async () => {
  expect(await layers('minimal')).toEqual({ splashes: 0, motes: 0, vents: 0, litter: 0, rain: 0 });
});

test('Ultra is full', async () => {
  // Sparks fly in the foundry; the rain falls in Outpost-04.
  expect(await layers('ultra')).toEqual({ splashes: 0, motes: 90, vents: 12, litter: 84, rain: 0 });
  expect(await layers('ultra', 'hub')).toMatchObject({ splashes: 580, rain: 650 });
});
