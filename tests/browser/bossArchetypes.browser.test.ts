/** The six boss models in the live figure view, and the marks of the lance and the fissure (six-boss-archetypes). */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createActorsView } from '../../src/game/view/actors';
import { BOSS_MODELS, type BossModelSpec, loadBossModel } from '../../src/game/view/actors/bossModels';
import { isContour } from '../../src/game/view/ink/contour';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import type { BossPatternId } from '../../src/sim/enemies/bossChoreography';
import { step } from '../../src/sim/step';
import { getActiveLiveBossTelegraphs, registerLiveBoss } from '../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../src/sim/systems/finaleRuntime';
import { noActions } from '../../src/sim/world/actions';
import { Enemy, Health, Position } from '../../src/sim/world/traits';

const W = 240;
const H = 240;
const TRIANGLE_LIMIT = 8000;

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
  renderer.dispose();
  canvas.remove();
});

/** A place seen from straight above, with the live figure view on it. */
async function open(sim: SimInternal, height: number) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x17191d);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.up.set(0, 0, -1);
  const ctx: ViewContext = {
    renderer,
    scene,
    camera,
    quality: QUALITY.mid,
    testMode: true,
    reducedMotion: false,
  };
  const actors = createActorsView(ctx, sim);
  scene.add(actors.group);
  await actors.ready;
  let tick = 0;
  const show = (at: { x: number; z: number }) => {
    camera.position.set(at.x, height, at.z);
    camera.lookAt(at.x, 0, at.z);
    tick++;
    const frame: FrameInfo = { tick, alpha: 1, time: tick / 60, dt: 1 / 60, focus: at, azimuth: 0 };
    actors.update(sim, sim.events, frame);
  };
  const draw = async () => {
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
  };
  const picture = async () => {
    await draw();
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(canvas, 0, 0);
    return g.getImageData(0, 0, W, H).data;
  };
  return { scene, camera, actors, show, draw, picture };
}

const triangles = (g: THREE.BufferGeometry) => (g.index ?? g.getAttribute('position')).count / 3;

describe('models', () => {
  const zones = new Map<string, readonly [string, BossModelSpec]>();
  for (const [zone, spec] of Object.entries(BOSS_MODELS))
    if (Number.isNaN(Number(zone)) && !zones.has(spec.id)) zones.set(spec.id, [zone, spec]);
  const shapes = new Set<string>();

  test.each([...zones.values()].map(([zone, spec]) => [spec.id, zone, spec] as const))(
    '%s stays within 8,000 triangles, shares its geometry and is freed',
    async (_id, zone, spec) => {
      const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
      sim.level.tilesetId = zone;
      const view = await open(sim, 12);
      try {
        const at = { x: sim.level.start.x, z: sim.level.start.z };
        const template = await loadBossModel(spec);
        if (!template) throw new Error(`${spec.id} did not load`);
        const shared = new Set<THREE.BufferGeometry>();
        const materials = new Set<THREE.Material>();
        template.root.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          shared.add(o.geometry);
          for (const m of [o.material].flat()) materials.add(m);
        });
        const outlines = new Set<THREE.BufferGeometry>();
        const freed = new Set<unknown>();
        for (const part of [...shared, ...materials])
          (part as THREE.BufferGeometry).addEventListener('dispose', () => freed.add(part));

        /** One boss comes, is drawn and is gone again. */
        const visit = async () => {
          const boss = spawnEnemy(sim, 'understudy', at.x + 2, at.z, {
            pack: 9999,
            elite: false,
            level: 1,
            awake: true,
          });
          view.show(at);
          await loadBossModel(spec); // the figure takes the model over once its file is read
          await new Promise(requestAnimationFrame);
          view.show(at);
          const figure = view.actors.group.getObjectByName(spec.id);
          const root = figure?.parent?.parent;
          if (!figure || !root) throw new Error(`${spec.id} is not on stage`);
          let count = 0;
          let own = 0;
          let outline = 0;
          root.traverseVisible((o) => {
            if (!(o instanceof THREE.Mesh)) return;
            // The outline draws the same body once more. It has its own limit below.
            if (isContour(o)) outline += triangles(o.geometry);
            else count += triangles(o.geometry);
          });
          figure.traverse((o) => {
            if (!(o instanceof THREE.Mesh)) return;
            if (isContour(o)) {
              outlines.add(o.geometry);
              return;
            }
            own += triangles(o.geometry);
            expect(shared.has(o.geometry)).toBe(true);
            for (const m of [o.material].flat()) expect(materials.has(m)).toBe(true);
          });
          await view.draw();
          const { geometries, textures, attributesSize, texturesSize } = renderer.info.memory;
          boss.destroy();
          view.show(at);
          expect(view.actors.group.getObjectByName(spec.id)).toBeUndefined();
          await view.draw();
          const after = renderer.info.memory;
          return {
            count,
            own,
            outline,
            during: { geometries, textures, attributesSize, texturesSize },
            after: {
              geometries: after.geometries,
              textures: after.textures,
              attributesSize: after.attributesSize,
              texturesSize: after.texturesSize,
            },
          };
        };

        const first = await visit();
        expect(first.own).toBeGreaterThan(500);
        expect(first.count).toBeGreaterThanOrEqual(first.own);
        expect(first.count).toBeLessThanOrEqual(TRIANGLE_LIMIT);
        expect(first.outline, 'one outline at most').toBeLessThanOrEqual(first.count);
        const second = await visit();
        expect(await visit()).toEqual(second);
        expect(second.after).toEqual(first.after);
        expect(outlines.size, 'all visits share one outline').toBeLessThanOrEqual(shared.size);

        const shape = [...shared]
          .map((g) => {
            g.computeBoundingBox();
            const size = g.boundingBox?.getSize(new THREE.Vector3()).toArray() ?? [];
            return `${triangles(g)}:${size.map((v) => v.toFixed(3)).join()}`;
          })
          .join('|');
        expect(shapes.has(shape), 'another boss has the same shape').toBe(false);
        shapes.add(shape);

        view.actors.dispose();
        await Promise.resolve();
        await Promise.resolve();
        expect(freed.size).toBe(shared.size + materials.size);
      } finally {
        view.actors.dispose();
        destroySim(sim);
      }
    },
  );

  test('there are six of them', () => expect(zones.size).toBe(6));
});

describe('marks before the blow', () => {
  const FAR = 6;

  /** Keeps boss and player apart, so that only the marked attack can reach the player. */
  async function watch(sim: SimInternal, pattern: BossPatternId, bossAt: { x: number; z: number }) {
    const player = sim.player;
    const boss = [...sim.world.query(Enemy)][0];
    if (!player || !boss) throw new Error('nobody on stage');
    const stand = { x: bossAt.x, z: bossAt.z + FAR };
    const view = await open(sim, 26);
    const mark = view.scene.getObjectByName(`boss-telegraph-${pattern}`);
    if (!mark) throw new Error(`no mark for ${pattern}`);
    let warned = 0;
    let checked = false;
    try {
      for (let n = 0; n < 60 * 40; n++) {
        player.set(Position, stand);
        boss.set(Position, bossAt);
        player.set(Health, { hp: 1e5, max: 1e5 });
        step(sim, noActions());
        view.show(stand);
        const live = getActiveLiveBossTelegraphs(sim.world)[0];
        const hurt = (player.get(Health)?.hp ?? 0) < 1e5;
        if (live?.attack.pattern !== pattern) {
          warned = 0;
          continue;
        }
        expect(mark.visible, `step ${n}`).toBe(true);
        if (hurt) return { warned, checked };
        if (live.progress < 1) warned++;
        if (checked || live.progress < 0.5 || live.progress >= 1) continue;

        // The mark lies on the lines along which the simulation will hit.
        const drawn: THREE.Vector3[] = [];
        mark.updateWorldMatrix(true, true);
        mark.traverseVisible((o) => {
          const line = o as THREE.Mesh;
          const from = line.geometry?.getAttribute('instanceStart');
          const to = line.geometry?.getAttribute('instanceEnd');
          if (!from || !to) return;
          for (let i = 0; i < from.count; i++)
            for (const end of [from, to])
              drawn.push(new THREE.Vector3().fromBufferAttribute(end, i).applyMatrix4(line.matrixWorld));
        });
        const near = (x: number, z: number) => Math.min(...drawn.map((p) => Math.hypot(p.x - x, p.z - z)));
        expect(live.attack.segments.length).toBeGreaterThan(0);
        for (const s of live.attack.segments) {
          expect(near(s.startX, s.startZ)).toBeLessThan(0.05);
          expect(near(s.endX, s.endZ)).toBeLessThan(0.05);
        }
        const shown = await view.picture();
        mark.visible = false;
        const bare = await view.picture();
        mark.visible = true;
        let changed = 0;
        for (let i = 0; i < shown.length; i += 4)
          if ([0, 1, 2].some((k) => Math.abs((shown[i + k] ?? 0) - (bare[i + k] ?? 0)) > 30)) changed++;
        expect(changed, 'pixels of the mark').toBeGreaterThan(60);
        checked = true;
      }
      throw new Error(`${pattern} never hit`);
    } finally {
      view.actors.dispose();
    }
  }

  test('the lance of the Pale Sovereign is drawn on its path before it hurts', async () => {
    const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
    try {
      enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
      const boss = finaleRuntime(sim)?.boss;
      const h = boss?.get(Health);
      const at = boss?.get(Position);
      if (!boss || !h || !at) throw new Error('no Sovereign');
      boss.set(Health, { hp: h.max * 0.39, max: h.max });
      const { warned, checked } = await watch(sim, 'piercing_lance', { x: at.x, z: at.z });
      expect(checked).toBe(true);
      expect(warned).toBeGreaterThanOrEqual(24);
    } finally {
      destroySim(sim);
    }
  });

  test('the fissure of a Zone boss is drawn on its path before it hurts', async () => {
    const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
    try {
      sim.level.tilesetId = 'cyanotype_vault';
      const { x, z } = sim.level.start;
      const boss = spawnEnemy(sim, 'understudy', x, z, { pack: 9999, elite: false, level: 1, awake: true });
      registerLiveBoss(sim, boss, { zoneId: 'cyanotype_vault' });
      const { warned, checked } = await watch(sim, 'ground_fissure', { x, z });
      expect(checked).toBe(true);
      expect(warned).toBeGreaterThanOrEqual(24);
    } finally {
      destroySim(sim);
    }
  });
});
