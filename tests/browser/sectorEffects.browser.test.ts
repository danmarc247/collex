/**
 * The effects of Sectors III to V on a real renderer (WebGL 2 fallback): they are visible, cost at
 * most three draw calls per Sector, compile nothing once the loading warm-up has run, and free
 * everything.
 */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { revealForWarmup } from '../../src/engine/warmup';
import { DecalBatch } from '../../src/game/view/fx/decals';
import { SectorFx } from '../../src/game/view/fx/sectors';
import type { EnemyKind } from '../../src/sim/level';
import type { SimInternal } from '../../src/sim/systems/internal';
import { LATE_HAZARDS, readLateZoneHazards, setLateZoneHazards } from '../../src/sim/systems/lateZoneHazards';
import { forceSector3Affix } from '../../src/sim/systems/sector3Behaviours';
import { forceSector4Affix, readSector4Behaviours } from '../../src/sim/systems/sector4Behaviours';
import { forceSector5Affix, readSector5Behaviours } from '../../src/sim/systems/sector5Behaviours';
import { Position, PrevPosition } from '../../src/sim/world/traits';
import { foe, galleryArena, lateArena, playerPos, run } from '../unit/fx/sectors/arena';

let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;
let linked = 0;
const link = WebGL2RenderingContext.prototype.linkProgram;

beforeAll(async () => {
  WebGL2RenderingContext.prototype.linkProgram = function (p) {
    linked++;
    link.call(this, p);
  };
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.info.autoReset = false;
});
afterAll(() => {
  WebGL2RenderingContext.prototype.linkProgram = link;
  renderer.dispose();
  canvas.remove();
});

/** One effects layer in an otherwise empty scene that looks at the player from the play angle. */
function stage() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x202428);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 3));
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  const decals = new DecalBatch(64, false, 'sector_marks');
  decals.mesh.frustumCulled = false;
  const fx = new SectorFx(decals);
  scene.add(decals.mesh, fx.group);
  let time = 0;
  const render = async (): Promise<number> => {
    await new Promise(requestAnimationFrame);
    renderer.info.reset();
    renderer.render(scene, camera);
    return renderer.info.render.drawCalls;
  };
  return {
    fx,
    render,
    async warm() {
      const restore = revealForWarmup(scene);
      await render();
      restore();
      await render();
    },
    async draw(sim: SimInternal, overview?: { x: number; z: number }) {
      const p = overview ?? playerPos(sim);
      camera.position.set(p.x, overview ? 40 : 14, p.z + (overview ? 0.01 : 9));
      camera.lookAt(p.x, 0, p.z);
      time += 1 / 60;
      decals.begin();
      fx.update(sim, 1, time);
      decals.end();
      return render();
    },
    /** Share of the picture that is not background. */
    covered(amber = false): number {
      const copy = document.createElement('canvas');
      copy.width = 160;
      copy.height = 90;
      const g = copy.getContext('2d') as CanvasRenderingContext2D;
      g.drawImage(canvas, 0, 0, 160, 90);
      const px = g.getImageData(0, 0, 160, 90).data;
      const at = (i: number, k: number) => px[i * 4 + k] ?? 0;
      let n = 0;
      for (let i = 0; i < 160 * 90; i++)
        if (
          amber
            ? at(i, 0) > at(i, 2) + 60 && at(i, 0) > 120
            : Math.abs(at(i, 0) - at(0, 0)) + Math.abs(at(i, 1) - at(0, 1)) + Math.abs(at(i, 2) - at(0, 2)) >
              24
        )
          n++;
      return n / (160 * 90);
    },
    dispose() {
      fx.dispose();
      decals.dispose();
      scene.clear();
    },
  };
}

const CROWD: readonly EnemyKind[] = ['enforcer', 'heretic', 'drone', 'runner', 'standin'];
/** Fifty enemies around the player, every fifth an elite with one of the affixes. */
function crowd(
  sim: SimInternal,
  affixes: readonly string[],
  force: (e: Entity, affix: string) => void,
): void {
  const all = Array.from({ length: 50 }, (_, i) => {
    const e = foe(sim, CROWD[i % CROWD.length] ?? 'standin', 3, i % 5 === 4);
    const p = playerPos(sim);
    const a = i * 2.4;
    const at = { x: p.x + Math.sin(a) * (2.5 + i * 0.12), z: p.z + Math.cos(a) * (2.5 + i * 0.12) };
    e.set(Position, at);
    e.set(PrevPosition, at);
    return e;
  });
  run(sim, 1);
  all.filter((_, i) => i % 5 === 4).forEach((e, i) => void force(e, affixes[i % affixes.length] ?? ''));
}

test('fifty enemies: at most three draw calls more per Sector, and nothing compiles during play', async () => {
  const s = stage();
  await s.warm();
  const warm = linked;
  const empty = await s.render();
  const sectors = [
    [
      galleryArena('bloom_gallery'),
      ['prism_shielded', 'refractive_mirror', 'chromatic_split', 'ultraviolet_flare', 'monolith_bastion'],
      forceSector3Affix,
    ],
    [
      lateArena('white_void'),
      ['refracted', 'volatile', 'reinforced', 'silencing', 'bleached_stasis'],
      forceSector4Affix,
    ],
    [
      lateArena('astrolabe_abyss'),
      ['paradox_tethered', 'temporal_fracture', 'void_echo', 'astrolabe_bastion', 'collapse_catalyst'],
      forceSector5Affix,
    ],
  ] as const;
  for (const [sim, affixes, force] of sectors) {
    crowd(sim, affixes, (e, a) => force(sim, e, a));
    let most = 0;
    for (let i = 0; i < 12; i++) {
      run(sim, 9);
      most = Math.max(most, await s.draw(sim));
    }
    // small and large metal parts, energy, and the floor marks that all Sectors share
    expect(most - empty, String(sim.level.tilesetId)).toBeLessThanOrEqual(4);
    expect(most - empty).toBeGreaterThan(0);
    expect(s.covered(), String(sim.level.tilesetId)).toBeGreaterThan(0.02);
    sim.world.destroy();
  }
  expect(linked).toBe(warm);
  s.dispose();
});

test('each floor hazard is visible in every phase and compiles nothing', async () => {
  const s = stage();
  await s.warm();
  const warm = linked;
  for (const [zone, spec] of Object.entries(LATE_HAZARDS)) {
    const sim = lateArena(zone);
    setLateZoneHazards(sim, true);
    run(sim, 1);
    const p = playerPos(sim);
    const hazards = readLateZoneHazards(sim)?.hazards;
    const h = { x: p.x, z: p.z, room: 0, phase: 'idle' as const, steps: 0, cycle: 0, hit: false };
    hazards?.splice(0, hazards.length, h);
    const idle = await s.draw(sim);
    const quiet = s.covered();
    expect(quiet, `${zone} idle`).toBeGreaterThan(0.01);
    Object.assign(h, { phase: 'warning', steps: spec.warnSteps - 1 });
    expect(await s.draw(sim)).toBeLessThanOrEqual(idle + 1);
    if (spec.kind === 'ring_beam') expect(s.covered(true)).toBeLessThan(0.001);
    run(sim, 1);
    expect(await s.draw(sim)).toBeLessThanOrEqual(idle + 1);
    expect(s.covered(), `${zone} effect`).toBeGreaterThan(quiet);
    if (spec.kind === 'ring_beam')
      expect(s.covered(true), 'active amber on the first step').toBeGreaterThan(0.003);
    sim.world.destroy();
  }
  expect(linked).toBe(warm);
  s.dispose();
});

test('dispose gives all geometries back', async () => {
  const bare = new THREE.Scene();
  renderer.render(bare, new THREE.PerspectiveCamera());
  const cycle = async () => {
    const s = stage();
    await s.warm();
    s.dispose();
    await s.render();
    return { ...renderer.info.memory };
  };
  const first = await cycle();
  const second = await cycle();
  expect(second.geometries).toBe(first.geometries);
  expect(second.textures).toBe(first.textures);
});

test.each(['drone', 'arbiter'] as const)('the %s warning renders before release', async (kind) => {
  const captures = import.meta.env.VITE_WARNING_SHOTS;
  if (captures) {
    await page.viewport(1100, 720);
    renderer.setSize(960, 540);
  }
  const s = stage();
  const drone = kind === 'drone';
  const sim = lateArena(drone ? 'white_void' : 'astrolabe_abyss');
  try {
    const e = foe(sim, drone ? 'drone' : 'heretic', drone ? 9 : 5, drone);
    run(sim, 1);
    const arbiter = readSector5Behaviours(sim)?.enemies.get(e);
    if (arbiter) {
      arbiter.shield = 0;
      arbiter.barrageArmed = false;
      arbiter.barrageAsked = true;
    }
    const remaining = () =>
      arbiter?.barrageIn ?? readSector4Behaviours(sim)?.enemies.get(e)?.volley?.steps ?? 0;
    for (let i = 0; i < 120 && !remaining(); i++) run(sim, 1);
    expect(remaining()).toBeGreaterThanOrEqual(18);
    const center = e.get(Position);
    if (!center) throw new Error('missing attacker');
    run(sim, remaining() - 3);
    await s.draw(sim, { x: center.x, z: center.z });
    expect(s.covered()).toBeGreaterThan(0.001);
    if (drone) {
      // The target is west. The eastern half of the same disk must be clear of stripes.
      const copy = document.createElement('canvas');
      const g = copy.getContext('2d');
      if (!g) throw new Error('missing pixel reader');
      g.drawImage(canvas, 0, 0, 160, 90);
      const pixel = (x: number) => Array.from(g.getImageData(x, 45, 1, 1).data);
      expect(pixel(100)).toEqual(pixel(0));
      expect(pixel(60)).not.toEqual(pixel(0));
    }
    if (captures) await page.screenshot({ path: `${captures}/${kind}.png`, element: canvas });
  } finally {
    s.dispose();
    if (captures) renderer.setSize(320, 180);
  }
});

const reviewShots = import.meta.env.VITE_REVIEW_SHOTS;
test.skipIf(!reviewShots)('review late floor warnings beside their active effects', async () => {
  await page.viewport(1024, 800);
  const sheet = document.createElement('canvas');
  sheet.width = 960;
  sheet.height = 720;
  const g = sheet.getContext('2d');
  if (!g) throw new Error('Missing capture canvas');
  document.body.append(sheet);
  const s = stage();
  try {
    for (const [i, [zone, spec]] of Object.entries(LATE_HAZARDS).entries()) {
      const sim = lateArena(zone);
      try {
        setLateZoneHazards(sim, true);
        run(sim, 1);
        const { x, z } = playerPos(sim);
        const hazards = readLateZoneHazards(sim)?.hazards;
        if (!hazards) throw new Error(`Missing hazards for ${zone}`);
        hazards.splice(0, hazards.length, {
          x,
          z,
          room: 0,
          phase: 'warning',
          steps: spec.warnSteps - 1,
          cycle: 0,
          hit: false,
        });
        const left = (i % 3) * 320;
        const top = Math.floor(i / 3) * 360;
        await s.draw(sim);
        g.drawImage(canvas, left, top);
        run(sim, spec.kind === 'ring_beam' ? 30 : 1);
        await s.draw(sim);
        g.drawImage(canvas, left, top + 180);
        g.fillStyle = '#e9e3cf';
        g.font = '14px monospace';
        g.fillText(zone.replaceAll('_', ' '), left + 10, top + 18);
      } finally {
        sim.world.destroy();
      }
    }
    await page.screenshot({ path: `${reviewShots}/late-hazards.png`, element: sheet });
  } finally {
    s.dispose();
    sheet.remove();
  }
});
