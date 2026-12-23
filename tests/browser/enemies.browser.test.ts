import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { activateLevelAssets, loadCharacter } from '../../src/engine/assets/loader';
import { QUALITY } from '../../src/engine/quality';
import { createActorsView } from '../../src/game/view/actors';
import { BOSS_MODELS } from '../../src/game/view/actors/bossModels';
import { ACT2_AFFIX_RIM_COLORS, resolveAct2AffixRimHex } from '../../src/game/view/actors/enemyView';
import {
  createPhaseShiftShockwaveRenderer,
  createSector2BossTelegraphRenderer,
  SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS,
} from '../../src/game/view/fx/bossTelegraphs';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { ACT2_AFFIX_IDS } from '../../src/sim/enemies/act2FoundryRoster';
import type { Level } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/sim';
import {
  Enemy,
  Facing,
  Health,
  IsPlayer,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
} from '../../src/sim/traits';

function fakeSector2Sim(world: ReturnType<typeof createWorld>): Sim {
  const level = {
    v: 1,
    theme: 'foundry',
    tilesetId: 'amber_dew',
    zoneId: 'amber_dew',
    seed: 13,
    depth: 0,
    w: 24,
    h: 24,
    tiles: [],
    surface: [],
    rooms: [],
    links: [],
    props: [],
    lights: [],
    spawns: [],
    stations: [],
    start: { x: 0, z: 0 },
    exit: { x: 0, z: 0 },
  } as unknown as Level;
  return {
    world,
    level,
    nav: { w: 0, h: 0, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
  };
}

let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let ctx: ViewContext;
const errors: string[] = [];
const onError = (e: ErrorEvent) => errors.push(String(e.message));
const raf = () => new Promise<number>((r) => requestAnimationFrame(r));

beforeAll(async () => {
  window.addEventListener('error', onError);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.2, 120);
  camera.position.set(0, 14, 12);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffcc88, 0x11151d, 1.4));
  ctx = { renderer, scene, camera, quality: QUALITY.mid, testMode: true, reducedMotion: false };
});

afterAll(() => {
  window.removeEventListener('error', onError);
  renderer.dispose();
});

describe('Sector 2 Enemies, Sector 2 Affix Rims, Cobalt Leviathan & Capstone Telegraphs (WebGL 2)', () => {
  test('boss_02_cobalt_leviathan.glb and Foundry enemy GLBs load and render cleanly in ActorsView', async () => {
    expect(BOSS_MODELS.amber_dew.id).toBe('boss_02_cobalt_leviathan');
    const bossResp = await fetch('/assets/bosses/boss_02_cobalt_leviathan.glb');
    expect(bossResp.ok).toBe(true);
    activateLevelAssets('sector-2', 'mid');
    const enforcerGltf = await loadCharacter('enforcer');
    expect(enforcerGltf).not.toBeNull();

    const world = createWorld();
    world.add(Run({ scene: 'foundry', depth: 0 }));
    world.spawn(
      IsPlayer,
      Position({ x: 0, z: 0 }),
      PrevPosition({ x: 0, z: 0 }),
      Facing({ angle: 0, prev: 0 }),
      Velocity,
      Player({ state: 'idle', speed: 4, weaponClass: 'halberd' }),
      Health({ hp: 100, max: 100 }),
    );
    const boss = world.spawn(
      Enemy({ kind: 'understudy', state: 'chase', awake: true, speed: 3, elite: false }),
      Position({ x: 3, z: 2 }),
      PrevPosition({ x: 3, z: 2 }),
      Facing({ angle: Math.PI, prev: Math.PI }),
      Velocity,
      Health({ hp: 1200, max: 1200 }),
    );
    const smelter = world.spawn(
      Enemy({ kind: 'heretic', state: 'chase', awake: true, speed: 2.4, elite: true }),
      Position({ x: -3, z: 2 }),
      PrevPosition({ x: -3, z: 2 }),
      Facing({ angle: 0, prev: 0 }),
      Velocity,
      Health({ hp: 200, max: 200 }),
    );

    const sim = fakeSector2Sim(world);
    (
      sim as unknown as {
        sector2EntityMeta: Record<number, { archetypeId: string; act2Affixes: string[] }>;
      }
    ).sector2EntityMeta = {
      [boss as number]: { archetypeId: 'cobalt_leviathan', act2Affixes: [] },
      [smelter as number]: { archetypeId: 'foundry_smelter', act2Affixes: ['thermal_crucible'] },
    };

    const view = createActorsView(ctx, sim);
    await view.ready;
    // The actor pool keeps shared geometry across floor changes, even without boot preloading.
    activateLevelAssets('sector-3', 'mid');
    expect((await loadCharacter('enforcer')) === enforcerGltf).toBe(true);

    const frame: FrameInfo = {
      tick: 1,
      alpha: 1,
      time: 1 / 60,
      dt: 1 / 60,
      focus: { x: 0, z: 0 },
      azimuth: 0,
    };
    view.update(sim, [], frame);
    await raf();
    renderer.render(scene, camera);

    expect(view.debug().actors).toBe(3);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    view.dispose();
    world.destroy();
    expect(errors).toEqual([]);
  }, 60_000);

  test('all 6 Sector 2 affixes resolve distinct rim colors and Sector 2 capstone telegraphs + phase rings render', async () => {
    const uniqueColors = new Set<number>();
    for (const affixId of ACT2_AFFIX_IDS) {
      const hex = resolveAct2AffixRimHex(affixId);
      expect(hex).toBe(ACT2_AFFIX_RIM_COLORS[affixId]);
      expect(typeof hex).toBe('number');
      if (hex !== null) uniqueColors.add(hex);
    }
    expect(uniqueColors.size).toBe(ACT2_AFFIX_IDS.length);

    const teleRenderer = createSector2BossTelegraphRenderer({ parent: scene, resolution: [320, 180] });
    const shockwaveRenderer = createPhaseShiftShockwaveRenderer({ parent: scene, resolution: [320, 180] });

    for (const pattern of SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS) {
      teleRenderer.activate(pattern, { x: 0, z: 0, angle: 0.4, progress: 0.75 });
      expect(teleRenderer.activePattern()).toBe(pattern);
      teleRenderer.update(0.5);
      await raf();
      renderer.render(scene, camera);
    }

    shockwaveRenderer.sync([
      {
        bossArchetype: 'cobalt_leviathan',
        sector2ZoneId: 'amber_dew',
        x: 0,
        z: 0,
        radiusMeters: 7.5,
        progress: 0.5,
        totalTicks: 48,
      },
    ]);
    expect(shockwaveRenderer.activeCount()).toBe(1);
    shockwaveRenderer.update(0.5);
    await raf();
    renderer.render(scene, camera);

    teleRenderer.dispose();
    shockwaveRenderer.dispose();
    expect(errors).toEqual([]);
  });
});
