import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createLevelView } from '../../src/game/view/level';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';

test.each(['corroded_noir', 'ferrofluid_forge', 'splintered_web'])(
  'outside the walkable floor of %s every pixel is pure black',
  async (zone) => {
    const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
    await renderer.init();
    renderer.setSize(160, 90);
    applyLook(renderer);
    const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
    expect(debugTravel(sim, zone)).toBe(true);
    const scene = new THREE.Scene();
    const rig = createCameraRig(16 / 9, { testMode: true });
    // Rain falls in front of everything, so it is left out here.
    const quality = { ...QUALITY.mid, rainStreaks: 0 };
    const ctx = { scene, renderer, quality, camera: rig.camera, testMode: true, reducedMotion: true };
    const pipeline = createPipeline(renderer, scene, rig.camera, quality);
    const level = createLevelView(ctx, sim);
    try {
      await level.ready;
      // The far corner of the map: the upper part of the picture lies beyond the grid.
      const focus = { x: 0, z: 0 };
      rig.snap(focus.x, focus.z);
      const frame = { focus, alpha: 1, time: 1, tick: 60, dt: 1 / 60, azimuth: rig.azimuth };
      rig.update(focus, null, frame.dt, frame.time);
      level.update(sim, [], frame);
      // The towers around the Zone are meant to be seen; between them nothing may show.
      const towers = level.group.getObjectByName('towers');
      if (towers) towers.visible = false;
      await new Promise(requestAnimationFrame);
      pipeline.render();
      const gl = renderer.domElement.getContext('webgl2');
      if (!gl) throw Error('no WebGL 2');
      const px = new Uint8Array(4);
      const at = new THREE.Vector3();
      let read = 0;
      for (let x = -14; x <= 0; x += 1)
        for (let z = -14; z <= 0; z += 1) {
          if (x > -2 && z > -2) continue;
          at.set(x, 0, z).project(rig.camera);
          if (Math.abs(at.x) > 0.98 || Math.abs(at.y) > 0.98) continue;
          const col = Math.floor((at.x * 0.5 + 0.5) * renderer.domElement.width);
          const row = Math.floor((at.y * 0.5 + 0.5) * renderer.domElement.height);
          gl.readPixels(col, row, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          expect([px[0], px[1], px[2]], `${x}, ${z}`).toEqual([0, 0, 0]);
          read++;
        }
      expect(read).toBeGreaterThan(20);
    } finally {
      level.dispose();
      rig.dispose();
      renderer.dispose();
      destroySim(sim);
    }
  },
  120000,
);
