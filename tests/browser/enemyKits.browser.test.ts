/** The enemies of Sectors I to V wear their own kit in the running view (Collex-i2w9). */
import { createWorld, type Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { type ActorsView, createActorsView } from '../../src/game/view/actors';
import type { JointedBatch } from '../../src/game/view/actors/jointedBatch';
import { EnemyKits } from '../../src/game/view/actors/kits';
import { FINALE_KITS, SECTOR_KITS, TEXTURED_KITS } from '../../src/game/view/actors/kits/table';
import { SECTORS, type TilesetId } from '../../src/game/view/level/tilesets';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import type { EnemyKind } from '../../src/shared/worldVocab';
import { ENEMY } from '../../src/sim/tuning';
import type { SimEvent } from '../../src/sim/world/events';
import type { Sim } from '../../src/sim/world/sim';
import {
  Corpse,
  Enemy,
  Facing,
  Health,
  IsPlayer,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
} from '../../src/sim/world/traits';

let renderer: THREE.WebGPURenderer;
let ctx: ViewContext;
let tick = 0;
const frame = (steps = 1): FrameInfo => {
  tick += steps;
  return { tick, alpha: 1, time: tick / 60, dt: steps / 60, focus: { x: 0, z: 0 }, azimuth: 0 };
};

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(0, 14, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  ctx = { renderer, scene, camera, quality: QUALITY.low, testMode: true, reducedMotion: false };
});
afterAll(() => renderer.dispose());

interface Stage {
  view: ActorsView;
  sim: Sim;
  spawn(kind: EnemyKind, x: number, z: number, elite?: boolean): Entity;
  /** Moves the same view to another zone, as the game does. */
  enter(zone: TilesetId): Promise<void>;
  /** Ids of the kits drawn in the last frame. */
  drawn(): string[];
  /** The body of a kit, which holds all its parts. */
  body(id: string): JointedBatch | undefined;
}

async function stage(
  zone: TilesetId,
  run: (s: Stage) => Promise<void>,
  quality: ViewContext['quality'] = ctx.quality,
): Promise<void> {
  const world = createWorld();
  world.add(Run);
  const levelOf = (tilesetId: TilesetId) =>
    ({
      v: 1,
      theme: 'foundry',
      seed: 7,
      depth: 0,
      w: 32,
      h: 32,
      tilesetId,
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
    }) as unknown as Sim['level'];
  const sim = {
    world,
    level: levelOf(zone),
    nav: { w: 0, h: 0, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
  } as unknown as Sim;
  world.spawn(
    IsPlayer,
    Position({ x: 0, z: 0 }),
    PrevPosition({ x: 0, z: 0 }),
    Facing,
    Velocity,
    Player({ state: 'idle', weaponClass: 'halberd' }),
    Health,
  );
  const view = createActorsView(quality === ctx.quality ? ctx : { ...ctx, quality }, sim);
  await view.prepare(sim);
  const bodies = () => {
    const found: { id: string; body: JointedBatch }[] = [];
    view.group.traverse((o) => {
      if (o.name.startsWith('figures_kit:'))
        found.push({ id: o.name.slice('figures_kit:'.length), body: o.userData.batch });
    });
    return found;
  };
  try {
    await run({
      view,
      sim,
      spawn: (kind, x, z, elite = false) =>
        world.spawn(
          Enemy({ kind, state: 'chase', awake: true, speed: 2, elite }),
          Position({ x, z }),
          PrevPosition({ x, z }),
          Facing({ angle: Math.PI, prev: Math.PI }),
          Velocity,
          Health,
        ),
      async enter(next) {
        (sim as { level: Sim['level'] }).level = levelOf(next);
        await view.prepare(sim);
      },
      drawn: () => [
        ...bodies()
          .filter((b) => b.body.count > 0)
          .map((b) => b.id),
      ],
      body: (id) => bodies().find((b) => b.id === id)?.body,
    });
  } finally {
    view.dispose();
    world.destroy();
  }
}

test('the kits load beside the label fonts, and nothing waits for labels that are switched off', async () => {
  let fontsLoaded = false;
  let resolveFont!: () => void;
  const fontGate = new Promise<void>((resolve) => {
    resolveFont = resolve;
  });
  let markFontRequested!: () => void;
  const fontRequested = new Promise<void>((resolve) => {
    markFontRequested = resolve;
  });
  const fonts = vi.spyOn(document.fonts, 'load').mockImplementation(async () => {
    markFontRequested();
    await fontGate;
    fontsLoaded = true;
    return [];
  });
  const started: boolean[] = [];
  const load = EnemyKits.prototype.prepare;
  vi.spyOn(EnemyKits.prototype, 'prepare').mockImplementation(function (this: EnemyKits, zone) {
    started.push(fontsLoaded);
    return load.call(this, zone);
  });
  let pendingStage: Promise<void> | undefined;
  try {
    pendingStage = stage('sodium_lightbox', async () => {});
    await fontRequested;
    await Promise.resolve();
    expect(fonts).toHaveBeenCalled();
    expect(started, 'the kits waited for the fonts').toEqual([false]);
    resolveFont();
    await pendingStage;
    pendingStage = undefined;
    expect(fontsLoaded).toBe(true);

    fonts.mockClear();
    ctx.combatText = false;
    await stage('sodium_lightbox', async () => {});
    expect(fonts).not.toHaveBeenCalled();
  } finally {
    resolveFont();
    await pendingStage?.catch(() => {});
    ctx.combatText = undefined;
    vi.restoreAllMocks();
  }
});

const zonesOf = (sector: number) => SECTORS.find((s) => s.sector === sector)?.zones ?? [];

// Scenario: Sector I has bodies (and the Sectors after it)
describe.each([1, 2, 3, 4, 5] as const)('Sector %i', (sector) => {
  test.each(Object.entries(SECTOR_KITS[sector]))('a %s is a %s, in every zone', async (kind, id) => {
    const [first, ...others] = zonesOf(sector) as TilesetId[];
    await stage(first as TilesetId, async (s) => {
      s.spawn(kind as EnemyKind, 0, 2);
      s.view.update(s.sim, [], frame());
      expect(s.drawn()).toEqual([id]);
      for (const zone of others) {
        await s.enter(zone);
        s.view.update(s.sim, [], frame());
        expect(s.drawn(), zone).toEqual([id]);
      }
    });
  });
});

test.each(Object.entries(FINALE_KITS))('in the finale a %s is a %s', async (kind, id) => {
  await stage('wet_room_finale', async (s) => {
    s.spawn(kind as EnemyKind, 0, 2);
    s.view.update(s.sim, [], frame());
    expect(s.drawn()).toEqual([id]);
  });
});

test('all 28 kits have an enemy that wears them', () => {
  const files = Object.keys(import.meta.glob('../../public/assets/enemies/parts/*.glb', { query: '?url' }));
  const ids = files.map((f) => f.replace(/^.*\/|\.glb$/g, '')).sort();
  expect(ids).toHaveLength(28);
  const worn = [...Object.values(SECTOR_KITS), FINALE_KITS].flatMap((k) => Object.values(k));
  expect([...new Set(worn)].sort()).toEqual(ids);
});

test('in Sector II the simulation names the enemy: a large Proxy Frame is a brute', async () => {
  await stage('sodium_lightbox', async (s) => {
    const e = s.spawn('standin', 0, 2, true) as unknown as number;
    s.sim.sector2EntityMeta = { [e]: { archetypeId: 'slag_brute' } } as never;
    s.view.update(s.sim, [], frame());
    expect(s.drawn()).toEqual(['slag_brute']);
  });
});

/** The files a tier needs for one body. The low tiers draw one plain body; from mid on both bodies are drawn, the near one in maps. */
const bodyFiles = (id: string, compact: boolean): string[] => {
  if (compact) return [`crowd/${id}.glb`];
  const maps = TEXTURED_KITS.has(id) ? [`maps/${id}_mask.webp`, `maps/${id}_normal.webp`] : [];
  return [`crowd/${id}.glb`, `parts/${id}.glb`, ...maps];
};
const LIBRARY = 'maps/library.webp';

for (const [tier, dir] of [
  ['low', 'crowd'],
  ['mid', 'parts'],
] as const) {
  test(`${tier} a kit loads with its zone only, and leaves with it`, async () => {
    const seen: string[] = [];
    const note = (url: string) => {
      const [, file] = url.split('/enemies/');
      if (file) seen.push(file);
    };
    const real = window.fetch;
    const spy = vi.spyOn(window, 'fetch').mockImplementation((input, init) => {
      note(String(input instanceof Request ? input.url : input));
      return real(input, init);
    });
    // The maps of a body are pictures, which do not come through fetch.
    const loadMap = THREE.TextureLoader.prototype.loadAsync;
    const maps = vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(function (
      this: THREE.TextureLoader,
      url,
      ...more
    ) {
      note(url);
      return loadMap.call(this, url, ...more);
    });
    try {
      await stage(
        'projection_sanctuary',
        async (s) => {
          // The material library belongs to all bodies: once per page, so an earlier test may have loaded it.
          const kits = () => seen.filter((f) => f !== LIBRARY).sort();
          const filesOf = (sector: 1 | 4) =>
            Object.values(SECTOR_KITS[sector]).flatMap((id) => bodyFiles(id, tier === 'low'));
          expect(seen).toEqual([]);
          await s.enter('corroded_noir');
          expect(kits()).toEqual(filesOf(1).sort());
          expect(s.body('noir_runner')).toBeTruthy();
          await s.enter('hub_foundry');
          expect(s.body('noir_runner')).toBeUndefined();
          expect(kits()).toEqual(filesOf(1).sort());
          await s.enter('white_void');
          expect(kits()).toEqual([...filesOf(1), ...filesOf(4)].sort());
          expect(seen.filter((f) => f === LIBRARY).length).toBeLessThanOrEqual(tier === 'low' ? 0 : 1);
          expect(s.body('vellum_phantom')).toBeTruthy();
          await s.enter('hub_bleach');
          expect(s.body('vellum_phantom')).toBeUndefined();
        },
        QUALITY[tier],
      );
    } finally {
      spy.mockRestore();
      maps.mockRestore();
    }
  });

  test(`${tier} a kit that does not load is reported and its enemies keep the plain chassis`, async () => {
    const real = window.fetch;
    const spy = vi
      .spyOn(window, 'fetch')
      .mockImplementation((input, init) =>
        String(input instanceof Request ? input.url : input).includes(`/enemies/${dir}/`)
          ? Promise.resolve(new Response(null, { status: 404 }))
          : real(input, init),
      );
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await stage(
        'white_void',
        async (s) => {
          s.spawn('runner', 1, 2);
          s.spawn('drone', -1, 2);
          s.view.update(s.sim, [], frame());
          expect(s.drawn()).toEqual([]);
          const count = (name: string) => (s.view.group.getObjectByName(name) as THREE.InstancedMesh).count;
          const chassis = s.view.group.getObjectByName('figures_chassis')?.userData.batch as JointedBatch;
          expect(chassis.drawn('torso')).toBe(1);
          expect(count('figures_weapon_enemy:runner')).toBe(1);
          expect(count('drones')).toBe(1);
          expect(error.mock.calls.filter((c) => String(c[0]).startsWith('Enemy kit'))).toHaveLength(5);
        },
        QUALITY[tier],
      );
    } finally {
      spy.mockRestore();
      error.mockRestore();
    }
  });
}

describe.each([
  ['drone', 'synaptic_cortex', 'synaptic_weaver', 2],
  ['heretic', 'astrolabe_abyss', 'astrolabe_arbiter', 0],
] as const)('a flying %s', (kind, zone, id, part) => {
  test('moves its parts with the time, holds still while frozen and falls when dead', async () => {
    await stage(zone, async (s) => {
      const e = s.spawn(kind, 0, 2);
      const pose = () => {
        s.view.update(s.sim, [], frame(6));
        const body = s.body(id) as JointedBatch;
        const key = body.keys.find((k) => k.startsWith(`kit:${id}:${part}:`)) as string;
        return [...(body.matrices(key)[0] as THREE.Matrix4).elements];
      };
      const far = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - (b[i] as number))));
      const start = pose();
      // The mesh may cast once, unseen, so that its shader is ready; no drone in the air does.
      if (kind === 'drone') expect(Reflect.get(s.body(id) as object, 'shadowCount')).toBe(0);
      if (kind === 'drone') {
        // Its own parts, measured from its body: a drone that hangs still must not look like a dead model.
        const cord = () => {
          pose();
          const body = s.body(id) as JointedBatch;
          const of = (n: number) =>
            body.matrices(
              body.keys.find((k) => k.startsWith(`kit:${id}:${n}:`)) as string,
            )[0] as THREE.Matrix4;
          return [...of(0).clone().invert().multiply(of(part)).elements];
        };
        const first = cord();
        expect(Math.max(...Array.from({ length: 10 }, () => far(cord(), first)))).toBeGreaterThan(1e-3);
      } else expect(far(pose(), start)).toBeGreaterThan(1e-3);
      e.set(Enemy, { state: 'frozen', speed: 0 });
      for (let i = 0; i < 6; i++) pose(); // the last blend of the figure ends
      expect(far(pose(), pose())).toBeLessThan(1e-5);
      const flying = pose()[13] as number;
      e.remove(Enemy);
      e.add(Corpse({ kind, steps: ENEMY.corpseSteps }));
      pose();
      // The view does not run simulation steps. Age the corpse by the same six ticks as each render.
      for (let i = 1; i <= 6; i++) {
        e.set(Corpse, { steps: ENEMY.corpseSteps - 6 * i });
        pose();
      }
      expect(pose()[13] as number).toBeLessThan(flying - 0.2);
      expect(s.drawn()).toHaveLength(1);
    });
  });
});

// Scenario: One name, two roles
test.each([
  ['sodium_lightbox', 'foundry_smelter', 'foundry_hand'],
  ['bloom_gallery', 'refractive_sentinel', 'gallery_usher'],
] as const)('in %s a trooper named %s wears a %s, the caster keeps the name', async (zone, name, trooper) => {
  await stage(zone, async (s) => {
    const small = s.spawn('standin', -1, 2) as unknown as number;
    const caster = s.spawn('heretic', 1, 2) as unknown as number;
    s.sim.sector2EntityMeta = { [small]: { archetypeId: name }, [caster]: { archetypeId: name } } as never;
    s.view.update(s.sim, [], frame());
    expect(s.drawn().sort()).toEqual([name, trooper].sort());
    expect(s.body(name)?.count).toBe(1);
    expect(s.body(trooper)?.count).toBe(1);
  });
});

test('50 enemies of a zone with kits: every one is drawn and no figure is built during play', async () => {
  await stage('sodium_lightbox', async (s) => {
    s.view.update(s.sim, [], frame());
    const built = s.view.debug().rigsCreated;
    const kinds = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;
    for (let i = 0; i < 50; i++)
      s.spawn(kinds[i % 5] as EnemyKind, (i % 10) - 5, 1 + Math.floor(i / 10), i % 9 === 0);
    s.view.update(s.sim, [], frame());
    expect(s.view.debug().rigsCreated).toBe(built);
    expect(s.drawn().sort()).toEqual([
      'ferrofluid_hound',
      'foundry_hand',
      'foundry_smelter',
      'slag_brute',
      'sodium_arc_drone',
    ]);
    expect(s.body('ferrofluid_hound')?.count).toBe(10);
    expect(s.body('foundry_hand')?.count).toBe(10);
    expect(s.body('foundry_smelter')?.count).toBe(10);
    expect(s.body('sodium_arc_drone')?.count).toBe(10);
  });
});

test('a struck enemy lights up on its armour for a moment, and not with reduced flashing', async () => {
  await stage('sodium_lightbox', async (s) => {
    s.view.update(s.sim, [], frame());
    const target = s.spawn('runner', 0, 1) as unknown as number;
    s.view.update(s.sim, [], frame());
    const body = s.body('ferrofluid_hound') as JointedBatch;
    const light = () => Math.max(...body.keys.map((k) => body.light(k)));
    const hit = { type: 'hit', target, killed: false, crit: false } as unknown as SimEvent;
    expect(light()).toBe(0);
    s.view.update(s.sim, [hit], frame());
    expect(light()).toBe(1);
    // The light is part of the shader: it has to compile and draw.
    ctx.scene.updateMatrixWorld(true);
    await ctx.renderer.renderAsync(ctx.scene, ctx.camera);
    s.view.update(s.sim, [], frame(8));
    expect(light()).toBe(0);
    ctx.reduceFlashing = true;
    try {
      s.view.update(s.sim, [hit], frame(30));
      expect(light()).toBe(0);
    } finally {
      ctx.reduceFlashing = false;
    }
  });
});

test('wall silhouettes change from the fallback drone to the loaded flying kit and clear on sleep', async () => {
  // An outpost has no kits, so a drone there is the plain one.
  await stage('hub_foundry', async (s) => {
    // The wall behind the player stays up. In front of the player it drops to an edge (lowWalls.ts) and hides nothing.
    const drone = s.spawn('drone', 0, -2);
    const count = () => {
      s.view.update(s.sim, [], frame());
      return (s.view.group.getObjectByName('enemies_behind_wall') as THREE.InstancedMesh | undefined)?.count;
    };
    expect(count()).toBe(1);
    drone.set(Position, { x: 0, z: 2 });
    drone.set(PrevPosition, { x: 0, z: 2 });
    expect(count(), 'behind a lowered wall').toBe(0);
    drone.set(Position, { x: 0, z: -2 });
    drone.set(PrevPosition, { x: 0, z: -2 });
    await s.enter('synaptic_cortex');
    const body = s.body('synaptic_weaver') as JointedBatch;
    expect(body.keys.length).toBeGreaterThan(1);
    const parts = () => body.keys.reduce((n, key) => n + body.drawn(key), 0);
    expect(count()).toBe(parts());
    drone.set(Enemy, { awake: false });
    expect(count()).toBe(0);
    drone.set(Enemy, { awake: true });
    expect(count()).toBe(parts());
  });
});

test('the seated arbitrator wears the prepared court body and leaves with the arena', async () => {
  await stage('wet_room_finale', async (s) => {
    Object.assign(s.sim.level, { props: [{ kind: 'office_chair', x: 1, z: 1, rot: 0 }] });
    s.view.update(s.sim, [], frame());
    expect(s.drawn()).toContain('court_standin');
    const chassis = s.view.group.getObjectByName('figures_chassis')?.userData.batch as JointedBatch;
    expect(chassis.drawn('torso')).toBe(0);
    await s.enter('hub_collapse');
    s.view.update(s.sim, [], frame());
    expect(s.body('court_standin')).toBeUndefined();
  });
});
