import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { loadViews } from '../../src/game/boot/registry';
import { createSim, destroySim } from '../../src/sim/create';
import { toSave } from '../../src/sim/save';

test('replacing the retained actor factory leaves one actor group and the same campaign state', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  const scene = new THREE.Scene();
  const ctx = {
    renderer,
    scene,
    camera: new THREE.PerspectiveCamera(),
    testMode: true,
    reducedMotion: false,
    quality: QUALITY.low,
  };
  const sim = createSim({ scene: 'tenement', seed: 7, skipPrologue: true });
  const before = JSON.stringify(toSave(sim));
  const groups = () => scene.children.filter((g) => g.name === 'actors');
  try {
    for (let cycle = 0; cycle < 2; cycle++) {
      const [, make] = await loadViews({
        warn: (name, error) => {
          throw new Error(name, { cause: error });
        },
      });
      if (!make) throw new Error('Missing actor module');
      try {
        const first = await make(ctx, sim);
        const group = groups()[0];
        expect(group).toBeDefined();
        first.dispose();
        const second = await make(ctx, sim);
        expect(groups()).toHaveLength(1);
        expect(groups()[0]).toBe(group);
        second.dispose();
      } finally {
        make.release?.();
      }
      expect(groups()).toHaveLength(0);
      expect(JSON.stringify(toSave(sim))).toBe(before);
    }
  } finally {
    destroySim(sim);
    renderer.dispose();
  }
});
