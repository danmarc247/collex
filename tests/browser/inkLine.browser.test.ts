/** openspec: grit-and-line, requirement "Ink line and hatched shade", on WebGL 2 at a tier that draws the contour. */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyLook } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import { setWhiteFloor } from '../../src/game/view/actors/hitTone';
import { inkHatch, inkLine } from '../../src/game/view/ink/look';
import type { ViewContext } from '../../src/game/view/types';
import type { EnemyKind } from '../../src/shared/worldVocab';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { spawnEnemy } from '../../src/sim/systems/combat';
import type { SimEvent } from '../../src/sim/world/events';
import { Enemy, Position, PrevPosition } from '../../src/sim/world/traits';

/** As many pixels per metre as a picture 1080 high has. */
const SIZE = 1080;
/** The middle of it is read: every figure fits. */
const CUT = 400;
let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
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

/** Brightness of the cut-out, 0 to 255 per pixel, as the screen shows it. */
type Picture = Float32Array;

interface Stage {
  readonly hero: Entity;
  readonly camera: THREE.Camera;
  readonly paper: THREE.Color;
  spawn(kind: EnemyKind): Entity;
  /** Draws the present state; the bodies in `struck` are hit in this frame. */
  update(...struck: Entity[]): void;
  shoot(): Promise<Picture>;
  /** Which pixels of the cut-out a figure covers, without its contour. */
  mask(): Promise<Uint8Array>;
}

async function stage(run: (s: Stage) => Promise<void>): Promise<void> {
  const scene = new THREE.Scene();
  const rig = createCameraRig(1, { testMode: true });
  const ctx: ViewContext = {
    scene,
    renderer,
    quality: QUALITY.mid,
    camera: rig.camera,
    testMode: true,
    reducedMotion: false,
  };
  const sim = createSim({ scene: 'reference', seed: 7 }) as SimInternal;
  sim.level.tilesetId = 'corroded_noir';
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const actors = createActorsView(ctx, sim);
  const hero = sim.player as Entity;
  const place = (e: Entity, x: number, z: number) => {
    e.set(Position, { x, z });
    e.set(PrevPosition, { x, z });
  };
  const paper = new THREE.Color(0x202020);
  scene.background = paper;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.4));
  const lamp = new THREE.DirectionalLight(0xffffff, 1.6);
  lamp.position.set(-4, 8, 3);
  scene.add(lamp);
  let time = 1;
  const read = async (): Promise<Uint8ClampedArray> => {
    await new Promise(requestAnimationFrame);
    renderer.render(scene, rig.camera);
    const copy = document.createElement('canvas');
    copy.width = copy.height = CUT;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    const from = (SIZE - CUT) / 2;
    g.drawImage(canvas, from, from - 40, CUT, CUT, 0, 0, CUT, CUT);
    return g.getImageData(0, 0, CUT, CUT).data;
  };
  try {
    await Promise.all([actors.ready, actors.prepareBoss(sim), actors.prepare(sim)]);
    rig.snap(12, 12);
    place(hero, 12, 12);
    await run({
      hero,
      camera: rig.camera,
      paper,
      spawn(kind) {
        place(hero, 40, 40);
        return spawnEnemy(sim, kind, 12, 12, { pack: 5, elite: false, level: 1, awake: true, guard: false });
      },
      update(...struck) {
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
        const frame = { focus: { x: 12, z: 12 }, alpha: 1, time, tick: 60, dt: 0, azimuth: rig.azimuth };
        actors.update(sim, events, frame);
        actors.update(sim, [], frame);
      },
      async shoot() {
        const px = await read();
        return Float32Array.from(
          { length: CUT * CUT },
          (_, i) => 0.2126 * (px[i * 4] ?? 0) + 0.7152 * (px[i * 4 + 1] ?? 0) + 0.0722 * (px[i * 4 + 2] ?? 0),
        );
      },
      async mask() {
        const [own, line] = [paper.getHex(), inkLine.value];
        paper.setHex(0xff00ff);
        inkLine.value = 0;
        const px = await read();
        paper.setHex(own);
        inkLine.value = line;
        return Uint8Array.from({ length: CUT * CUT }, (_, i) => {
          const [r = 0, g = 0, b = 0] = px.subarray(i * 4, i * 4 + 3);
          return r > 150 && g < 60 && b > 150 ? 0 : 1;
        });
      },
    });
  } finally {
    inkLine.value = inkHatch.value = 1;
    actors.dispose();
    destroySim(sim);
    rig.dispose();
    scene.clear();
  }
}

const mean = (px: Picture, use: (i: number) => boolean): number => {
  let [sum, n] = [0, 0];
  px.forEach((v, i) => {
    if (!use(i)) return;
    sum += v;
    n++;
  });
  return sum / Math.max(1, n);
};

/** Share of the outline, 0 to 1, next to which something is darker than both the body and the floor. */
function outlined(px: Picture, body: Uint8Array, floor: number): number {
  const inside = mean(px, (i) => body[i] === 1);
  const limit = Math.min(inside, floor) * 0.75;
  let [edge, dark] = [0, 0];
  for (let y = 3; y < CUT - 3; y++) {
    for (let x = 3; x < CUT - 3; x++) {
      const i = y * CUT + x;
      const steps = [1, -1, CUT, -CUT];
      const out = steps.filter((s) => !body[i + s]);
      if (!body[i] || out.length === 0) continue;
      edge++;
      if (out.some((s) => Math.min(px[i + s] as number, px[i + 2 * s] as number) < limit)) dark++;
    }
  }
  return dark / Math.max(1, edge);
}

const KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone', 'understudy'] as const;

// Scenario: Line at game distance
test('on a floor as bright as itself every figure has a darker outline along two thirds of its length', async () => {
  await stage(async (s) => {
    const check = async (name: string) => {
      s.update();
      const body = await s.mask();
      // A floor of the same brightness: found in two steps, as the screen does not answer linearly.
      const wanted = mean(await s.shoot(), (i) => body[i] === 1);
      let [low, high] = [0, 255];
      for (let i = 0; i < 7; i++) {
        const grey = Math.round((low + high) / 2);
        s.paper.setRGB(grey / 255, grey / 255, grey / 255, THREE.SRGBColorSpace);
        const now = mean(await s.shoot(), (k) => k < CUT);
        if (now < wanted) low = grey;
        else high = grey;
      }
      const px = await s.shoot();
      const floor = mean(px, (i) => i < CUT);
      expect(Math.abs(floor - wanted), name).toBeLessThan(12);
      const share = outlined(px, body, floor);
      inkLine.value = 0;
      const without = outlined(await s.shoot(), body, floor);
      inkLine.value = 1;
      console.info(`ink ${name}: ${share.toFixed(2)} with, ${without.toFixed(2)} without`);
      expect(share, name).toBeGreaterThanOrEqual(2 / 3);
      expect(without, `${name} without the line`).toBeLessThan(share);
    };
    await check('hero');
    for (const kind of KINDS) {
      const e = s.spawn(kind);
      await check(kind);
      e.destroy();
    }
  });
});

/** Mean change of the brightness of small patches of the body from one picture to the next. */
function flicker(pictures: readonly Picture[], body: Uint8Array, stepX: number): number {
  const patch = 10;
  const series = new Map<number, number[]>();
  pictures.forEach((px, n) => {
    const shift = Math.round(n * stepX);
    for (let y = patch; y < CUT - 2 * patch; y += patch) {
      for (let x = 60; x < CUT - 60; x += patch) {
        let [sum, whole] = [0, true];
        for (let dy = 0; dy < patch; dy++)
          for (let dx = 0; dx < patch; dx++) {
            const i = (y + dy) * CUT + x + dx;
            if (!body[i]) whole = false;
            sum += px[i + shift] ?? 0;
          }
        if (!whole) continue;
        const key = y * CUT + x;
        series.set(key, [...(series.get(key) ?? []), sum / patch ** 2]);
      }
    }
  });
  let [sum, n] = [0, 0];
  for (const values of series.values())
    for (let i = 1; i < values.length; i++) {
      sum += Math.abs((values[i] as number) - (values[i - 1] as number));
      n++;
    }
  expect(n).toBeGreaterThan(30);
  return sum / n;
}

// Scenario: Calm while moving
test('a camera at walking speed makes hatched surfaces flicker no more than plain ones', async () => {
  await stage(async (s) => {
    const right = new THREE.Vector3().setFromMatrixColumn(s.camera.matrixWorld, 0);
    const home = s.camera.position.clone();
    // 4.5 m in a second.
    const step = 4.5 / 60;
    for (const kind of ['enforcer', 'understudy'] as const) {
      const e = s.spawn(kind);
      s.update();
      const body = await s.mask();
      const walk = async (hatch: number): Promise<Picture[]> => {
        inkHatch.value = hatch;
        const out: Picture[] = [];
        for (let i = 0; i < 9; i++) {
          s.camera.position.copy(home).addScaledVector(right, (i - 4) * step);
          s.camera.updateMatrixWorld();
          out.push(await s.shoot());
        }
        s.camera.position.copy(home);
        s.camera.updateMatrixWorld();
        return out;
      };
      const middle = (px: Picture[]) => px.slice(4);
      const perMetre = SIZE / (2 * Math.tan((46 * Math.PI) / 360) * 15.5);
      const shift = -step * perMetre;
      const [hatched, plain] = [middle(await walk(1)), middle(await walk(0))];
      // The strokes are there at all.
      const [first, bare] = [hatched[0] as Picture, plain[0] as Picture];
      const drawn = mean(
        first.map((v, k) => Math.abs(v - (bare[k] as number))),
        (k) => body[k] === 1,
      );
      expect(drawn, `strokes on ${kind}`).toBeGreaterThan(0.5);
      const [a, b] = [flicker(hatched, body, shift), flicker(plain, body, shift)];
      console.info(`ink flicker ${kind}: hatched ${a.toFixed(2)}, plain ${b.toFixed(2)} of 255`);
      // Half a step of 255 is what rounding alone does.
      expect(a, kind).toBeLessThanOrEqual(b + 0.5);
      e.destroy();
    }
    inkHatch.value = 1;
  });
});

test('a hit shows as clearly with the line as without it', async () => {
  await stage(async (s) => {
    const lift = async (e: Entity, line: number): Promise<number> => {
      inkLine.value = line;
      s.update();
      const body = await s.mask();
      const calm = mean(await s.shoot(), (i) => body[i] === 1);
      s.update(e);
      return mean(await s.shoot(), (i) => body[i] === 1) - calm;
    };
    const check = async (name: string, e: Entity) => {
      const [with_, without] = [await lift(e, 1), await lift(e, 0)];
      expect(without, name).toBeGreaterThan(3);
      expect(with_, name).toBeGreaterThan(without * 0.8);
    };
    await check('hero', s.hero);
    for (const kind of ['enforcer', 'understudy'] as const) {
      const e = s.spawn(kind);
      await check(kind, e);
      e.destroy();
    }
  });
});
