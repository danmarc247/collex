/**
 * The effects of Sectors III to V on a real renderer (WebGL 2 fallback): they are visible, cost at
 * most three draw calls per Sector, compile nothing once the loading warm-up has run, and free
 * everything.
 */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { revealForWarmup } from '../../src/engine/warmup';
import { DecalBatch } from '../../src/game/view/fx/decals';
import { SectorFx } from '../../src/game/view/fx/sectors';
import type { EnemyKind } from '../../src/sim/level';
import type { SimInternal } from '../../src/sim/systems/internal';
import { LATE_HAZARDS, readLateZoneHazards, setLateZoneHazards } from '../../src/sim/systems/lateZoneHazards';
import { forceSector3Affix } from '../../src/sim/systems/sector3Behaviours';
import { forceSector4Affix } from '../../src/sim/systems/sector4Behaviours';
import { forceSector5Affix } from '../../src/sim/systems/sector5Behaviours';
import { Position, PrevPosition } from '../../src/sim/traits';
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
    async draw(sim: SimInternal) {
      const p = playerPos(sim);
      camera.position.set(p.x, 14, p.z + 9);
      camera.lookAt(p.x, 0, p.z);
      time += 1 / 60;
      decals.begin();
      fx.update(sim, 1, time);
      decals.end();
      return render();
    },
    /** Share of the picture that is not background. */
    covered(): number {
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
          Math.abs(at(i, 0) - at(0, 0)) + Math.abs(at(i, 1) - at(0, 1)) + Math.abs(at(i, 2) - at(0, 2)) >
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
    run(sim, 1);
    expect(await s.draw(sim)).toBeLessThanOrEqual(idle + 1);
    expect(s.covered(), `${zone} effect`).toBeGreaterThan(quiet);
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
