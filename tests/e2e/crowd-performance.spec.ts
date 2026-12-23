/**
 * Collex-gbjj: a fight with 50 enemies on screen must not slow down.
 *
 * Software rendering on a shared machine says nothing about absolute frame time. What does carry
 * over to every machine: no shader compiles once play has started, no figures cloned when a crowd
 * appears, draw calls stay in the budget of GAME.md (300), and the main thread needs only a few
 * times the work of the empty scene, measured in the same run. COLLEX_PERF=1 also checks frame intervals.
 * Confirm the browser uses the target GPU before interpreting those timings.
 *
 * The picture is small because the software renderer needs up to 0.4 s per frame for the pixels of a
 * 640 x 360 one on 4 CPUs, too long for 270 frames on GitHub. Draw calls and triangles stay the same.
 */
import { expect, test } from '@playwright/test';
import { checkPerfRenderer, combatOptions, FRAME_P95_MS, hardware } from './combatBenchmark';
import { waitForGame } from './gameBoot';

declare global {
  interface Window {
    __linked: string[];
  }
}

/** Most CPU work a frame with 50 enemies may take, as a multiple of a frame without any. */
const MAX_CROWD_COST = 2.5;
const KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;

/** The plain figures of Sector I, and the named enemies of a zone from every later sector. */
const PLACES = [
  ['plain figures', ''],
  ['Sector II kits', '&tileset=sodium_lightbox'],
  ['Sector III kits', '&tileset=triptych_monolith'],
  ['Sector IV kits', '&tileset=white_void'],
  ['Sector V kits', '&tileset=synaptic_cortex'],
] as const;
test.use(combatOptions);

for (const [place, query] of PLACES)
  test(`50 enemies on screen, ${place}: no shader compiles, draw calls and CPU work within budget`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.__linked = [];
      const proto = WebGL2RenderingContext.prototype;
      const link = proto.linkProgram;
      proto.linkProgram = function (program) {
        const name = (gl: WebGL2RenderingContext) =>
          (gl.getAttachedShaders(program) ?? [])
            .map((s) => /\/\/ (?:Three\.js .*)?(.*)/.exec(gl.getShaderSource(s) ?? '')?.[1])
            .join(' | ');
        window.__linked.push(name(this));
        return link.call(this, program);
      };
    });
    await page.goto(`/?test=1&seed=7&scene=tenement&quality=mid&forceWebGL=1${query}`);
    await waitForGame(page, 90_000);
    await checkPerfRenderer(page);

    const r = await page.evaluate(async (kinds) => {
      const g = window.__game;
      if (!g) throw new Error('no game');
      g.setActions({ commands: [{ type: 'god_mode', on: true }] });
      for (let i = 0; i < 5; i++) await g.frame();
      const calm = await g.bench(60);
      const baselineEnemies = g.snapshot().enemies;
      const before = window.__linked.length;

      // The first sight of a crowd, elites included.
      g.setActions({
        commands: kinds.flatMap((kind) => [
          { type: 'spawn_enemy' as const, kind, count: 8, radius: 2 },
          { type: 'spawn_enemy' as const, kind, count: 2, radius: 2, elite: true },
        ]),
      });
      const crowd = await g.bench(60);
      const spawned = g.snapshot().enemies - baselineEnemies;
      // Then a real fight: hits, crits, deaths, drops and screen effects.
      g.setActions({ attack: true });
      const fight = await g.bench(150);
      return {
        error: g.error,
        faults: g.faults,
        calm,
        crowd,
        fight,
        spawned,
        compiled: window.__linked.slice(before),
      };
    }, KINDS);

    expect(r.error, 'Renderer or game loop failed during the benchmark').toBeNull();
    expect(r.faults, 'Uncaught errors during the benchmark').toBe(0);
    for (const [phase, frames] of [
      ['calm', 60],
      ['crowd', 60],
      ['fight', 150],
    ] as const) {
      const sample = r[phase];
      console.log(`crowd-performance, ${place}, ${phase}`, {
        adaptiveScale: sample.adaptiveScale,
        peakDrawCalls: sample.peakDrawCalls,
        buffer: [sample.counts?.width, sample.counts?.height],
        fps: Math.round(1000 / sample.frameMs.mean),
        frameMean: sample.frameMs.mean,
        frameP95: sample.frameMs.p95,
        worstFrame: sample.frameMs.worst,
        finalTriangles: sample.triangles,
        cpuMedian: sample.cpuMs.median,
        cpuP95: sample.cpuMs.p95,
        simP95: sample.simStepMs.p95,
      });
      expect.soft(sample.adaptiveScale, phase).toBe(1);
      expect.soft(sample.renderedFrames, phase).toBe(frames);
      expect.soft(sample.peakDrawCalls, phase).toBeLessThanOrEqual(300);
      if (hardware) {
        expect.soft(sample.frameMs.p95, phase).toBeLessThanOrEqual(FRAME_P95_MS);
        expect.soft(sample.frameMs.worst, phase).toBeLessThanOrEqual(33);
        expect.soft(sample.cpuMs.p95, phase).toBeLessThan(16.6);
        expect.soft(sample.simStepMs.p95, phase).toBeLessThan(4);
      }
    }
    expect(r.spawned, '50 enemies must survive the crowd phase').toBe(50);
    expect(r.compiled, 'shaders compiled during play').toEqual([]);
    // Medians: other programs on the machine add spikes to single frames, not to half of them.
    expect(
      r.crowd.cpuMs.median / r.calm.cpuMs.median,
      'CPU work of the crowd against the empty scene',
    ).toBeLessThan(MAX_CROWD_COST);
    expect(
      r.fight.cpuMs.median / r.calm.cpuMs.median,
      'CPU work of the fight against the empty scene',
    ).toBeLessThan(MAX_CROWD_COST);
  });
