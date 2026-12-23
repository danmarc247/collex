import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import { createLevelView } from '../../src/game/view/level';
import { resolveTileset } from '../../src/game/view/level/tilesets';
import { setWallVisibility, WALL_VISIBILITY, wallVisibility } from '../../src/game/view/wallVisibility/mode';
import { noActions } from '../../src/sim/actions';
import { createSim, destroySim } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { Enemy, Player, Position } from '../../src/sim/traits';

const backends = import.meta.env.VITE_GRADE_WEBGPU === '1' ? ['WebGL 2', 'WebGPU'] : ['WebGL 2'];
const compare = import.meta.env.VITE_WALL_COST === '1';
const cases = backends.flatMap((backend) =>
  compare
    ? WALL_VISIBILITY.map((mode) => ({ backend, tier: 'mid' as const, mode }))
    : (['low', 'mid'] as const).map((tier) => ({ backend, tier, mode: wallVisibility() })),
);

test.each(cases)(
  'Sector I $tier $mode crowd, combat labels and boss fit the $backend render budget',
  async ({ backend, tier, mode }) => {
    const renderer = new THREE.WebGPURenderer({ forceWebGL: backend === 'WebGL 2' });
    const faults: unknown[] = [];
    renderer.onDeviceLost = (info) => faults.push(info);
    renderer.onError = (info) => faults.push(info);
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
    const previous = wallVisibility();
    setWallVisibility(mode);
    const level = createLevelView(ctx, sim);
    const actors = createActorsView(ctx, sim);
    // Three reports failed pipeline creation via console.error even with onError set.
    const errors = vi.spyOn(console, 'error');
    try {
      expect(Boolean((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend)).toBe(
        backend === 'WebGPU',
      );
      await Promise.all([level.ready, actors.ready, actors.prepareBoss(sim), actors.prepare(sim)]);
      const actions = noActions();
      const focus = sim.world.queryFirst(Player)?.get(Position);
      if (!focus) throw new Error('player not found');
      rig.snap(focus.x, focus.z);
      let previousFrame = 0;
      const intervals: number[] = [];
      let peak = 0;
      let bossPeak = 0;
      let bossRendered = false;
      let outlineRendered = false;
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
        if (compare && tick >= 95 && tick < 216) {
          const now = performance.now();
          if (previousFrame) intervals.push(now - previousFrame);
          previousFrame = now;
        }
        bossRendered = false;
        scene.traverseVisible((object) => {
          if (object.name === 'crown_horns')
            object.onAfterRender = () => {
              bossRendered = true;
            };
          if (object.name === 'enemies_behind_wall')
            object.onAfterRender = () => {
              outlineRendered = true;
            };
        });
        renderer.info.reset();
        pipeline.render();
        const calls = renderer.info.render.drawCalls;
        triangles = Math.max(triangles, renderer.info.render.triangles);
        peak = Math.max(peak, calls);
        if (tick >= 216) {
          expect(bossRendered).toBe(true);
          bossPeak = Math.max(bossPeak, calls);
        }
      }
      // Drain submitted passes before disposal drops their validation scopes.
      if (backend === 'WebGPU') {
        const { device } = renderer.backend as unknown as { device: GPUDevice };
        await device.queue.onSubmittedWorkDone();
      }
      expect(faults).toEqual([]);
      expect(errors).not.toHaveBeenCalled();
      expect(outlineRendered).toBe(mode === 'outline');
      if (compare) {
        expect(intervals).toHaveLength(120);
        intervals.sort((a, b) => a - b);
        console.log(
          'WALL_COST',
          JSON.stringify({
            backend,
            mode,
            tier,
            peak,
            bossPeak,
            triangles,
            medianMs: intervals[59],
            p95Ms: intervals[113],
          }),
        );
      }
      console.info('Sector I render budget', { backend, tier, peak, bossPeak, triangles });
      expect(bossPeak).toBeGreaterThan(0);
      expect(triangles).toBeGreaterThan(0);
      expect(triangles).toBeLessThanOrEqual(tier === 'low' ? 200000 : 500000);
      expect(peak).toBeGreaterThan(0);
      expect(peak).toBeLessThanOrEqual(tier === 'low' ? 150 : 135);
    } finally {
      setWallVisibility(previous);
      errors.mockRestore();
      actors.dispose();
      level.dispose();
      destroySim(sim);
      rig.dispose();
      renderer.dispose();
    }
  },
  180000,
);
