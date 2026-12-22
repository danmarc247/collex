import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import { createLevelView } from '../../src/game/view/level';
import { resolveTileset } from '../../src/game/view/level/tilesets';
import { noActions } from '../../src/sim/actions';
import { createSim, destroySim } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { Enemy, Player, Position } from '../../src/sim/traits';

test.each(['low', 'mid'] as const)(
  'Sector I %s crowd, combat labels and boss fit the render budget',
  async (tier) => {
    const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
    await renderer.init();
    renderer.info.autoReset = false;
    renderer.setSize(160, 90);
    applyLook(renderer);
    const scene = new THREE.Scene();
    const rig = createCameraRig(16 / 9, { testMode: true });
    const quality = QUALITY[tier];
    const ctx = { scene, renderer, quality, camera: rig.camera, testMode: true, reducedMotion: false };
    const pipeline = createPipeline(renderer, scene, rig.camera, quality);
    const sim = createSim({ scene: 'tenement', seed: 7, skipPrologue: true });
    sim.level.tilesetId = 'corroded_noir';
    const level = createLevelView(ctx, sim);
    const actors = createActorsView(ctx, sim);
    try {
      await Promise.all([level.ready, actors.ready, actors.prepareBoss(sim), actors.prepare(sim)]);
      const actions = noActions();
      const focus = sim.world.queryFirst(Player)?.get(Position);
      if (!focus) throw new Error('player not found');
      rig.snap(focus.x, focus.z);
      let peak = 0;
      let triangles = 0;
      const baseline = sim.world.query(Enemy).length;
      expect(resolveTileset(sim.level).id).toBe('corroded_noir');
      for (let tick = 1; tick <= 220; tick++) {
        if (tick === 1) actions.commands.push({ type: 'god_mode', on: true });
        if (tick === 6)
          for (const kind of ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const) {
            actions.commands.push(
              { type: 'spawn_enemy', kind, count: 8, radius: 2 },
              { type: 'spawn_enemy', kind, count: 2, radius: 2, elite: true },
            );
          }
        if (tick === 216)
          actions.commands.push({ type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 3 });
        actions.attack = tick > 65;
        step(sim, actions);
        actions.commands.length = 0;
        const frame = { focus, alpha: 1, time: tick / 60, tick, dt: 1 / 60, azimuth: rig.azimuth };
        rig.update(focus, null, frame.dt, frame.time);
        level.update(sim, sim.events, frame);
        actors.update(sim, sim.events, frame);
        if (tick === 65) expect(sim.world.query(Enemy).length).toBe(baseline + 50);
        if (tick === 215) expect(sim.world.query(Enemy).length).toBeLessThan(baseline + 50);
        // Measure the full mid-tier fight, and the crowd, hit burst and boss on low.
        if (tick < 65 || (tier === 'low' && tick !== 65 && tick !== 161 && tick !== 216)) continue;
        await new Promise(requestAnimationFrame);
        renderer.info.reset();
        pipeline.render();
        const calls = renderer.info.render.drawCalls;
        triangles = Math.max(triangles, renderer.info.render.triangles);
        peak = Math.max(peak, calls);
      }
      expect(scene.getObjectByName('crown_horns')?.visible).toBe(true);
      expect(triangles).toBeGreaterThan(0);
      expect(triangles).toBeLessThanOrEqual(tier === 'low' ? 200000 : 500000);
      expect(peak).toBeGreaterThan(0);
      expect(peak).toBeLessThanOrEqual(tier === 'low' ? 150 : 135);
    } finally {
      actors.dispose();
      level.dispose();
      destroySim(sim);
      rig.dispose();
      renderer.dispose();
    }
  },
  180000,
);
