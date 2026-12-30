/** openspec: hits-and-bosses-stay-visible, requirement "Hits stay visible on white floors", on WebGL 2. */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyLook } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import { isWhiteFloor, setWhiteFloor } from '../../src/game/view/actors/hitTone';
import type { TilesetId } from '../../src/game/view/level/tilesets';
import type { ViewContext } from '../../src/game/view/types';
import type { EnemyKind } from '../../src/shared/worldVocab';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { spawnEnemy } from '../../src/sim/systems/combat';
import type { SimEvent } from '../../src/sim/world/events';
import { Enemy, Position, PrevPosition } from '../../src/sim/world/traits';

const W = 640;
const H = 640;
const FLOOR = { white: 0xf0f0f2, dark: 0x17191d } as const;
let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  document.body.append(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: true });
  await renderer.init();
  applyLook(renderer);
});
afterAll(() => {
  setWhiteFloor(false);
  renderer.dispose();
  canvas.remove();
});

type Picture = Uint8ClampedArray;
interface Tone {
  pixels: number;
  /** Relative luminance, 0 to 1. */
  light: number;
  red: number;
  green: number;
  blue: number;
}

interface Stage {
  sim: SimInternal;
  ctx: ViewContext;
  hero: Entity;
  /** Colour of the light over the scene. */
  lamp(hex: number): void;
  spawn(kind: EnemyKind): Entity;
  /** Draws the present state without a step; the bodies in `struck` are hit in this frame. */
  draw(...struck: Entity[]): Promise<Picture>;
  /** The mean colour of `picture` where a body stands. */
  body(picture: Picture): Tone;
  /** Share of the body that is nearly white in `picture`, 0 to 1. */
  blown(picture: Picture): number;
  /** The strongest hit any figure shows now, 0 to 1. */
  flash(): number;
  /** The mean colour of `picture` where no body stands. */
  floor(picture: Picture): Tone;
}

async function stage(zone: TilesetId, run: (s: Stage) => Promise<void>): Promise<void> {
  const scene = new THREE.Scene();
  const rig = createCameraRig(W / H, { testMode: true });
  const ctx: ViewContext = {
    scene,
    renderer,
    quality: QUALITY.low,
    camera: rig.camera,
    testMode: true,
    reducedMotion: false,
  };
  const sim = createSim({ scene: 'reference', seed: 7 }) as SimInternal;
  sim.level.tilesetId = zone;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const actors = createActorsView(ctx, sim);
  const focus = { x: 12, z: 12 };
  const hero = sim.player as Entity;
  const place = (e: Entity, x: number, z: number) => {
    e.set(Position, { x, z });
    e.set(PrevPosition, { x, z });
  };
  scene.background = new THREE.Color(FLOOR[zone === 'white_void' ? 'white' : 'dark']);
  const lamp = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5);
  scene.add(lamp);
  let time = 1;

  const shoot = async (): Promise<Picture> => {
    await new Promise(requestAnimationFrame);
    // Sparks and numbers have their own colours. Only the bodies are looked at.
    const effects: THREE.Object3D[] = [];
    scene.traverse((o) => {
      const { material } = o as THREE.Mesh;
      const all = Array.isArray(material) ? material : material ? [material] : [];
      if (o.visible && all.some((m) => m.transparent || m.blending !== THREE.NormalBlending)) effects.push(o);
    });
    for (const o of effects) o.visible = false;
    renderer.render(scene, rig.camera);
    for (const o of effects) o.visible = true;
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(canvas, 0, 0);
    return g.getImageData(0, 0, W, H).data;
  };
  const tone = (px: Picture, use: (i: number) => boolean): Tone => {
    const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const sum = [0, 0, 0];
    let pixels = 0;
    for (let i = 0; i < W * H; i++) {
      if (!use(i)) continue;
      pixels++;
      for (const c of [0, 1, 2]) sum[c] = (sum[c] as number) + lin((px[i * 4 + c] ?? 0) / 255);
    }
    const [red = 0, green = 0, blue = 0] = sum.map((v) => v / Math.max(1, pixels));
    return { pixels, light: 0.2126 * red + 0.7152 * green + 0.0722 * blue, red, green, blue };
  };
  try {
    await Promise.all([actors.ready, actors.prepareBoss(sim), actors.prepare(sim)]);
    rig.snap(focus.x, focus.z);
    let mask: Picture | null = null;
    const paper = scene.background as THREE.Color;
    const bodyAt = (i: number): boolean => {
      const [r = 0, g = 0, b = 0] = (mask as Picture).subarray(i * 4, i * 4 + 3);
      return !(r > 150 && g < 60 && b > 150);
    };
    await run({
      sim,
      ctx,
      hero,
      lamp: (hex) => void lamp.color.setHex(hex),
      spawn(kind) {
        place(hero, 40, 40);
        return spawnEnemy(sim, kind, 12, 12, { pack: 5, elite: false, level: 1, awake: true, guard: false });
      },
      async draw(...struck) {
        if (hero.get(Position)?.x !== 40) place(hero, 12, 12);
        // Long enough after the last picture that no earlier flash is left.
        time += 2;
        const events = struck.map(
          (e): SimEvent => ({
            type: 'hit',
            target: e as number,
            x: 12,
            z: 12,
            amount: 1,
            crit: false,
            player: e === hero,
            killed: false,
          }),
        );
        const frame = { focus, alpha: 1, time, tick: 60, dt: 0, azimuth: rig.azimuth };
        actors.update(sim, events, frame);
        // The hero shows a hit one frame later.
        actors.update(sim, [], frame);
        const picture = await shoot();
        const own = paper.getHex();
        paper.setHex(0xff00ff);
        mask = await shoot();
        paper.setHex(own);
        return picture;
      },
      body: (px) => tone(px, bodyAt),
      blown(px) {
        let all = 0;
        let white = 0;
        for (let i = 0; i < W * H; i++) {
          if (!bodyAt(i)) continue;
          all++;
          if (Math.min(px[i * 4] ?? 0, px[i * 4 + 1] ?? 0, px[i * 4 + 2] ?? 0) > 215) white++;
        }
        return white / Math.max(1, all);
      },
      flash() {
        let most = 0;
        scene.traverse((o) => {
          most = Math.max(most, o.userData.flash ?? 0);
        });
        return most;
      },
      floor: (px) => tone(px, (i) => !bodyAt(i)),
    });
  } finally {
    actors.dispose();
    destroySim(sim);
    rig.dispose();
    scene.clear();
  }
}

const KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'understudy'] as const;
/** Skin, sand and rust have more red than blue. A struck body may not lean that way, whatever the lamp. */
const WARM = 1.1;

test('Struck on white: hero, enemies and boss turn to ink, darker than before', async () => {
  await stage('white_void', async (s) => {
    const check = async (name: string, e: Entity) => {
      await s.draw();
      const calm = s.body(await s.draw());
      const picture = await s.draw(e);
      const struck = s.body(picture);
      expect(isWhiteFloor()).toBe(true);
      expect(calm.pixels, name).toBeGreaterThan(300);
      expect(struck.light, `${name} against the floor`).toBeLessThan(s.floor(picture).light / 2);
      expect(struck.light, `${name} darkens`).toBeLessThan(calm.light * 0.8);
      expect(struck.red, `${name} is no flesh`).toBeLessThan(WARM * struck.blue + 0.002);
    };
    await check('hero', s.hero);
    for (const kind of KINDS) {
      const e = s.spawn(kind);
      await check(kind, e);
      e.destroy();
    }
  });
});

test('Struck on dark: hero, enemies and boss flash cold, under an amber lamp as well', async () => {
  await stage('corroded_noir', async (s) => {
    const check = async (name: string, e: Entity) => {
      await s.draw();
      const calm = s.body(await s.draw());
      const struck = s.body(await s.draw(e));
      expect(isWhiteFloor()).toBe(false);
      expect(struck.light, name).toBeGreaterThan(calm.light * 1.1);
      expect(struck.red, `${name} is no flesh`).toBeLessThan(WARM * struck.blue + 0.002);
      s.lamp(0xffa040);
      await s.draw();
      const amber = s.body(await s.draw(e));
      s.lamp(0xffffff);
      expect(amber.red, `${name} under amber`).toBeLessThan(WARM * amber.blue);
    };
    await check('hero', s.hero);
    for (const kind of KINDS) {
      const e = s.spawn(kind);
      await check(kind, e);
      e.destroy();
    }
  });
});

// Scenario: The struck hero keeps its shape
test('Struck on dark: the hero keeps its shading and is no white cut-out', async () => {
  await stage('corroded_noir', async (s) => {
    await s.draw();
    const calm = s.blown(await s.draw());
    const struck = s.blown(await s.draw(s.hero));
    expect(struck - calm).toBeLessThan(0.2);
  });
});

test.each(['white_void', 'corroded_noir'] as const)(
  'Reduce flashing: a hit leaves the hero as it is on %s',
  async (zone) => {
    await stage(zone, async (s) => {
      await s.draw();
      await s.draw(s.hero);
      expect(s.flash(), 'without the setting').toBeGreaterThan(0.5);
      s.ctx.reduceFlashing = true;
      await s.draw(s.hero);
      expect(s.flash()).toBe(0);
    });
  },
);

test('the ink follows the level when the figures stay', async () => {
  await stage('corroded_noir', async (s) => {
    await s.draw();
    expect(isWhiteFloor()).toBe(false);
    s.sim.level = { ...s.sim.level, tilesetId: 'white_void' };
    await s.draw();
    expect(isWhiteFloor()).toBe(true);
  });
});
