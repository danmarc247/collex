import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import { createLevelView } from '../../src/game/view/level';
import { createSim, destroySim } from '../../src/sim/create';
import { hexToWorld } from '../../src/sim/hex';
import { sectorSeed } from '../../src/sim/level/generate';
import { labyrinthActive, labyrinthRooms } from '../../src/sim/level/labyrinth';
import { Player, Position, PrevPosition } from '../../src/sim/traits';

const shots = import.meta.env.VITE_REVIEW_SHOTS;
test.skipIf(!shots)(
  'review an active cave room in the WebGL fallback',
  async () => {
    const sim = createSim({ scene: 'tenement', seed: 3, skipPrologue: true });
    const actualSeed = sectorSeed('tenement', sim.level.seed, 0);
    expect(labyrinthActive('tenement', actualSeed, 0)).toBe(true);
    const rooms = sim.level.rooms.filter((r) => r.kind !== 'corridor');
    const ids = labyrinthRooms(
      rooms.map((r) => ({ ...r, template: r.anchor })),
      rooms.filter((r) => r.kind !== 'combat').map((r) => r.id),
      actualSeed,
    );
    const room = rooms.filter((r) => ids.includes(r.id)).sort((a, b) => b.w * b.h - a.w * a.h)[0];

    if (!room) throw Error('Missing cave');
    const focus = hexToWorld(Math.floor(room.x + room.w / 2), Math.floor(room.y + room.h / 2));
    const actor = sim.world.queryFirst(Player);
    if (!actor) throw Error('Missing player');
    actor.set(Position, focus);
    actor.set(PrevPosition, focus);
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
      await page.screenshot({ path: `${shots}/cave.png` });
    } finally {
      actors.dispose();
      level.dispose();
      destroySim(sim);
      rig.dispose();
      renderer.domElement.remove();
      document.body.style.margin = margin;
      renderer.dispose();
    }
  },
  90000,
);
