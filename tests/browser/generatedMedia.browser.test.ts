/** Spec generated-media: reduced motion and reduced flashing hold every filmed light wall on its still frame. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createLevelView } from '../../src/game/view/level';
import { type LightWall, resolveLightWalls } from '../../src/game/view/level/stations/lightWall';
import type { ViewContext } from '../../src/game/view/types';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';
import { Enemy } from '../../src/sim/world/traits';

const W = 480;
const H = 270;
let renderer: THREE.WebGPURenderer;

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.setSize(W, H);
  applyLook(renderer);
  document.body.style.margin = '0';
  document.body.append(renderer.domElement);
});
afterAll(() => renderer.dispose());

const raf = () => new Promise(requestAnimationFrame);

async function openFilmed(place: string, reducedMotion: boolean, reduceFlashing: boolean) {
  const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  expect(debugTravel(sim, place)).toBe(true);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const scene = new THREE.Scene();
  const rig = createCameraRig(W / H, { testMode: true });
  const quality = { ...QUALITY.mid, rainStreaks: 0 };
  const ctx: ViewContext = {
    scene,
    renderer,
    quality,
    camera: rig.camera,
    testMode: false,
    reducedMotion,
    reduceFlashing,
  };
  const pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const level = createLevelView(ctx, sim);
  await level.ready;
  const walls = resolveLightWalls(sim.level, level.tileset.id);
  const wall = walls[0] as LightWall;
  const panels = level.group.getObjectByName('light-walls') as THREE.Mesh;

  const renderAt = async (time: number) => {
    const focus = { x: wall.x + wall.nx * 6, z: wall.z + wall.nz * 6 };
    const azimuth = Math.atan2(wall.nx, wall.nz) + 0.15;
    rig.snap(focus.x, focus.z);
    rig.rotate(azimuth - rig.azimuth, -0.95);
    rig.zoom(8);
    const frame = { focus, alpha: 1, time, tick: Math.round(time * 60), dt: 1 / 60, azimuth };
    for (let i = 0; i < 10; i++) rig.update(focus, null, frame.dt, 1);
    level.update(sim, [], frame);
    await raf();
    pipeline.render();
  };

  return {
    ctx,
    panels,
    renderAt,
    close() {
      level.dispose();
      rig.dispose();
      destroySim(sim);
    },
  };
}

// Scenario: Reduced motion
test.each(['projection_sanctuary', 'corroded_noir'] as const)(
  'in %s, reduced motion and reduced flashing show the still frame instead of the film',
  async (place) => {
    const v = await openFilmed(place, true, false);
    try {
      const still = v.panels.material;
      await v.renderAt(1);
      await new Promise((r) => setTimeout(r, 300));
      await v.renderAt(1.3);
      // Reduced motion: stays on still material.
      expect(v.panels.material).toBe(still);

      // Normal playback: switches to the video material.
      v.ctx.reducedMotion = false;
      v.ctx.reduceFlashing = false;
      await v.renderAt(2);
      await vi.waitFor(() => expect(v.panels.material).not.toBe(still), { timeout: 15_000 });

      // Reduced flashing: immediately returns to the still frame.
      v.ctx.reduceFlashing = true;
      await v.renderAt(2.5);
      expect(v.panels.material).toBe(still);

      // Reduced motion again: remains on the still frame.
      v.ctx.reduceFlashing = false;
      v.ctx.reducedMotion = true;
      await v.renderAt(3);
      expect(v.panels.material).toBe(still);
    } finally {
      v.close();
    }
  },
  90_000,
);
