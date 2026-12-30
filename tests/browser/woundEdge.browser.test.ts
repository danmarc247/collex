import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createScreenFeedback } from '../../src/game/game/screenFeedback';
import type { SimEvent } from '../../src/sim/world/events';

const W = 320;
const H = 180;

// Scenario: Heavy hit
test.each([
  ['dark', 0.004],
  ['white', 0.85],
] as const)('on a %s Zone the red stays at the rim and leaves the middle alone', async (_, ground) => {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.setSize(W, H);
  applyLook(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ground, ground, ground);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  const pipeline = createPipeline(renderer, scene, camera, { ...QUALITY.mid, grain: false });
  const read = document.createElement('canvas');
  read.width = W;
  read.height = H;
  const g = read.getContext('2d', { willReadFrequently: true });
  if (!g) throw Error('No canvas');
  // The real way from the hit to the picture, with the flash that lies over the whole of it.
  const feedback = createScreenFeedback({ rig: { addShake() {} }, reducedMotion: () => false });
  const blow = { type: 'hit', x: 0, z: 0, amount: 999, player: true, crit: true, killed: false } as SimEvent;
  const shoot = async () => {
    await new Promise(requestAnimationFrame);
    pipeline.render();
    g.drawImage(canvas, 0, 0, W, H);
    return g.getImageData(0, 0, W, H).data;
  };
  try {
    const rest = await shoot();
    pipeline.controls.wound = feedback.wound.frame;
    expect(await shoot()).toEqual(rest);
    for (let hit = 0; hit < 12; hit++) {
      feedback.handle([blow]);
      pipeline.controls.flash = feedback.flash.level;
      pipeline.controls.flashColor.setHex(feedback.flash.color);
      const now = await shoot();
      let all = 0;
      let middle = 0;
      const sides = [0, 0];
      for (let i = 0; i < now.length; i += 4) {
        if (Math.abs((now[i] ?? 0) - (rest[i] ?? 0)) + Math.abs((now[i + 1] ?? 0) - (rest[i + 1] ?? 0)) < 24)
          continue;
        const x = ((i / 4) % W) / W;
        const y = Math.floor(i / 4 / W) / H;
        all++;
        const side = x < 0.5 ? 0 : 1;
        sides[side] = (sides[side] ?? 0) + 1;
        if (x > 0.22 && x < 0.78 && y > 0.1 && y < 0.9) middle++;
      }
      const share = all / (W * H);
      expect(share, `hit ${hit}`).toBeGreaterThan(0.04);
      // A quarter of the view is where a red flash becomes a risk.
      expect(share, `hit ${hit}`).toBeLessThan(0.2);
      expect(middle, `hit ${hit}`).toBe(0);
      expect(Math.min(...sides), `hit ${hit}`).toBeGreaterThan(0);
      feedback.wound.update(1.1, false);
      feedback.flash.update(1.1, false);
    }
  } finally {
    pipeline.dispose();
    renderer.dispose();
  }
});
