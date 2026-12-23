import * as THREE from 'three/webgpu';
import { expect } from 'vitest';
import { page } from 'vitest/browser';
import { applyLook, createPipeline } from '../../../src/engine/look';
import { QUALITY } from '../../../src/engine/quality';
import { createCameraRig } from '../../../src/game/camera';
import { createActorsView } from '../../../src/game/view/actors';
import { createLevelView } from '../../../src/game/view/level';
import type { SimInternal } from '../../../src/sim/create';

const shots = import.meta.env.VITE_REVIEW_SHOTS;

/** Renders the simulation around a point in the WebGL fallback and saves the picture for the review. */
export async function capture(sim: SimInternal, focus: { x: number; z: number }, name: string) {
  await page.viewport(1280, 720);
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.setSize(1280, 720);
  applyLook(renderer);
  const margin = document.body.style.margin;
  document.body.style.margin = '0';
  document.body.append(renderer.domElement);
  const scene = new THREE.Scene();
  const rig = createCameraRig(16 / 9, { testMode: true });
  const quality = QUALITY.mid;
  const ctx = { scene, renderer, quality, camera: rig.camera, testMode: true, reducedMotion: false };
  const pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const level = createLevelView(ctx, sim);
  const actors = createActorsView(ctx, sim);
  try {
    await Promise.all([level.ready, actors.ready, actors.prepare(sim)]);
    rig.snap(focus.x, focus.z);
    for (let tick = 1; tick <= 4; tick++) {
      const frame = { focus, alpha: 1, time: tick / 60, tick, dt: 1 / 60, azimuth: rig.azimuth };
      rig.update(focus, null, frame.dt, frame.time);
      level.update(sim, sim.events, frame);
      actors.update(sim, sim.events, frame);
      await new Promise(requestAnimationFrame);
      pipeline.render();
    }
    expect(renderer.info.render.drawCalls).toBeGreaterThan(0);
    if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
  } finally {
    actors.dispose();
    level.dispose();

    rig.dispose();
    renderer.domElement.remove();
    document.body.style.margin = margin;
    renderer.dispose();
  }
}
