/**
 * Collex-gbjj: a fight with 50 enemies on screen must not slow down.
 *
 * Software rendering on a shared machine says nothing about absolute frame time. What does carry
 * over to every machine: no shader compiles once play has started, no figures cloned when a crowd
 * appears, draw calls stay in the budget of GAME.md (300), and the main thread needs only a few
 * times the work of the empty scene, measured in the same run. The 16.6 ms frame itself is checked
 * on a quiet machine with COLLEX_PERF=1.
 *
 * The picture is small because the software renderer needs up to 0.4 s per frame for the pixels of a
 * 640 x 360 one on 4 CPUs, too long for 270 frames on GitHub. Draw calls and triangles stay the same.
 */
import { expect, test } from '@playwright/test';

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
test.use({ viewport: process.env.COLLEX_PERF ? { width: 640, height: 360 } : { width: 160, height: 90 } });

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
    await page.waitForFunction(() => window.__game?.ready || window.__game?.error, null, { timeout: 90_000 });

    const r = await page.evaluate(async (kinds) => {
      const g = window.__game;
      if (!g) throw new Error('no game');
      g.setActions({ commands: [{ type: 'god_mode', on: true }] });
      for (let i = 0; i < 5; i++) await g.frame();
      const calm = await g.bench(60);
      const before = window.__linked.length;

      // The first sight of a crowd, elites included.
      g.setActions({
        commands: kinds.flatMap((kind) => [
          { type: 'spawn_enemy' as const, kind, count: 8, radius: 2 },
          { type: 'spawn_enemy' as const, kind, count: 2, radius: 2, elite: true },
        ]),
      });
      const crowd = await g.bench(60);
      // Then a real fight: hits, crits, deaths, drops and screen effects.
      g.setActions({ attack: true });
      const fight = await g.bench(150);
      return { calm, crowd, fight, compiled: window.__linked.slice(before) };
    }, KINDS);

    const ms = (b: typeof r.calm) =>
      [b.cpuMs.median, b.cpuMs.mean, b.cpuMs.p95, b.cpuMs.worst].map((v) => v.toFixed(1)).join('/');
    console.log(
      `crowd-performance, ${place}: draw calls ${r.calm.drawCalls} -> ${r.crowd.drawCalls}; cpu ms (median/mean/p95/worst) calm ${ms(r.calm)}, crowd ${ms(r.crowd)}, fight ${ms(r.fight)}`,
    );
    expect(r.compiled, 'shaders compiled during play').toEqual([]);
    expect(r.crowd.drawCalls).toBeLessThanOrEqual(300);
    expect(r.fight.drawCalls).toBeLessThanOrEqual(300);
    // Medians: other programs on the machine add spikes to single frames, not to half of them.
    expect(
      r.crowd.cpuMs.median / r.calm.cpuMs.median,
      'CPU work of the crowd against the empty scene',
    ).toBeLessThan(MAX_CROWD_COST);
    expect(
      r.fight.cpuMs.median / r.calm.cpuMs.median,
      'CPU work of the fight against the empty scene',
    ).toBeLessThan(MAX_CROWD_COST);
    if (process.env.COLLEX_PERF) {
      expect(r.crowd.cpuMs.p95).toBeLessThan(16.6);
      expect(r.fight.cpuMs.p95).toBeLessThan(16.6);
    }
  });
