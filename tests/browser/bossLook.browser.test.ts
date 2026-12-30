/** The six bosses on a real renderer: they move with their clips and their outline shows in the dark. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createBossFigure } from '../../src/game/view/actors/bossFigure';
import {
  BOSS_MODELS,
  type BossModelSpec,
  disposeBossModelCache,
  loadBossModel,
} from '../../src/game/view/actors/bossModels';
import type { BossSigns } from '../../src/game/view/actors/bossMotion';
import type { CharacterRig } from '../../src/game/view/actors/character';
import { BOSS_SIZE } from '../../src/game/view/actors/tuning';
import { BOSS_PHASE_SHIFT_INVULN_TICKS } from '../../src/sim/systems/bossChoreography';
import { ENEMY, ENEMY_STATS } from '../../src/sim/tuning';

const W = 160;
const H = 160;
let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
});
afterAll(() => {
  disposeBossModelCache();
  renderer.dispose();
  canvas.remove();
});

const REST: BossSigns = {
  state: 'chase',
  steps: 0,
  speed: 0,
  attack: 0,
  windup: 0,
  shifted: -1,
  cast: null,
  dead: -1,
};

async function stage(spec: BossModelSpec) {
  const template = await loadBossModel(spec);
  if (!template) throw new Error(`${spec.id} did not load`);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  camera.position.set(0, 4.5, 4.5);
  camera.lookAt(0, 1.4, 0);
  const rig = {
    root: new THREE.Group(),
    lean: new THREE.Group(),
    afterUpdate: null,
  } as unknown as CharacterRig;
  rig.root.add(rig.lean);
  scene.add(rig.root);
  const figure = createBossFigure(template, rig, 1, false);
  /** The picture as red, green, blue, opacity per pixel. */
  const shoot = async (): Promise<Uint8ClampedArray> => {
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(canvas, 0, 0);
    return g.getImageData(0, 0, W, H).data;
  };
  /** Pixels brighter than the wall behind, as `x + y * W`. */
  const lit = async (signs: BossSigns): Promise<Set<number>> => {
    for (let i = 0; i < 40; i++) {
      figure.motion.follow(signs);
      rig.afterUpdate?.(1 / 60);
    }
    const px = await shoot();
    const out = new Set<number>();
    for (let i = 0; i < W * H; i++)
      if ((px[i * 4] ?? 0) + (px[i * 4 + 1] ?? 0) + (px[i * 4 + 2] ?? 0) > 90) out.add(i);
    return out;
  };
  /** Middle brightness, 0 to 255, of the pixels the figure covers. */
  const body = async (): Promise<number> => {
    scene.background = new THREE.Color(0xff00ff);
    const mask = await shoot();
    scene.background = new THREE.Color(0x000000);
    const px = await shoot();
    const seen: number[] = [];
    for (let i = 0; i < W * H; i++) {
      const [r = 0, g = 0, b = 0] = mask.subarray(i * 4, i * 4 + 3);
      if (r > 200 && g < 40 && b > 200) continue;
      seen.push(0.21 * (px[i * 4] ?? 0) + 0.72 * (px[i * 4 + 1] ?? 0) + 0.07 * (px[i * 4 + 2] ?? 0));
    }
    seen.sort((a, b) => a - b);
    return seen[seen.length >> 1] ?? 0;
  };
  return { figure, scene, lit, body };
}

const specs = [...new Map(Object.values(BOSS_MODELS).map((s) => [s.id, s])).values()];

describe.each(specs.map((s) => [s.id, s] as const))('%s', (_id, spec) => {
  test('its outline shows without any lamp, and it moves', async () => {
    const s = await stage(spec);
    const rest = await s.lit(REST);
    // The optics alone light a few dozen pixels.
    expect(rest.size).toBeGreaterThan(W * H * (spec.edge < 0.5 ? 0.004 : 0.012));
    const moved = (now: Set<number>) => [...now].filter((i) => !rest.has(i)).length;
    const raised = await s.lit({ ...REST, state: 'windup', steps: 40 });
    expect(moved(raised), 'arm raised').toBeGreaterThan(20);
    const thrown = await s.lit({ ...REST, shifted: BOSS_PHASE_SHIFT_INVULN_TICKS / 6 });
    expect(moved(thrown), 'thrown back').toBeGreaterThan(20);
    const fallen = await s.lit({ ...REST, dead: 200 });
    expect(moved(fallen), 'fallen').toBeGreaterThan(20);
    s.figure.dispose();
    s.scene.clear();
  });

  test('its width fits the area in which the simulation takes hits', async () => {
    const template = await loadBossModel(spec);
    if (!template) throw new Error(`${spec.id} did not load`);
    const half = new THREE.Box3().setFromObject(template.root, true).getSize(new THREE.Vector3()).x / 2;
    const radius = ENEMY_STATS.understudy.radius;
    expect(Math.abs(half * BOSS_SIZE.zone - radius), 'boss of a Zone').toBeLessThan(0.4);
    const floorRadius = radius * ENEMY.eliteRadius;
    expect(Math.abs(half * BOSS_SIZE.floor - floorRadius), 'guard of a floor').toBeLessThan(0.4);
  });

  // Scenario: On a dark floor
  test('its body is not a black hole in the light of a dark zone, and a hit shows on it', async () => {
    const s = await stage(spec);
    s.scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 0.6));
    await s.lit(REST);
    const calm = await s.body();
    // On white floors a dark boss is the one that stands out.
    // The Ochre Sovereign's polished plates have no environment to reflect in this fixture.
    if (spec.floor === 'dark') expect(calm).toBeGreaterThan(spec.id === 'boss_01_ochre_sovereign' ? 34 : 40);
    else expect(calm).toBeLessThan(40);
    s.figure.hit(1, 1, false);
    const struck = await s.body();
    expect(struck - calm).toBeGreaterThan(12);
    s.figure.hit(1, 2, false);
    expect(Math.abs((await s.body()) - calm)).toBeLessThan(2);
    s.figure.dispose();
    s.scene.clear();
  });
});
