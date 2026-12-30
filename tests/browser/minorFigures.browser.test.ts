/** openspec: art-direction-overhaul, minor-figure-look. The lean bodies as they are drawn. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createCameraRig } from '../../src/game/camera';
import { createReviewFigure, type ReviewFigure } from '../../src/game/view/actorReview/figure';
import { REVIEW_MODELS, type ReviewModel } from '../../src/game/view/actorReview/registry';
import { FigureBatches } from '../../src/game/view/actors/figureBatches';
import { EnemyKits } from '../../src/game/view/actors/kits';
import { FINALE_KITS, isLean, SECTOR_KITS, type ZoneKits } from '../../src/game/view/actors/kits/table';
import lean from '../../src/game/view/actors/leanProportions.json';
import { PLAYER_HEIGHT } from '../../src/game/view/actors/tuning';
import { KIND_SIZE } from '../../src/sim/enemies/speciesBody';

const shots = import.meta.env.VITE_REVIEW_SHOTS;
const SIZE = 256;
const BACK = 0xff00ff;
/** Places whose bodies are all rebuilt. The hounds are, on the skeleton of their clips. */
const DONE: [string, ZoneKits][] = [
  ...Object.entries(SECTOR_KITS).map(([s, kits]): [string, ZoneKits] => [`Sector ${s}`, kits]),
  ['finale', FINALE_KITS] as [string, ZoneKits],
].filter(([, kits]) => Object.values(kits).every((id) => isLean(id) || id.endsWith('_hound')));

let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true, antialias: false });
  await renderer.init();
  renderer.setSize(SIZE, SIZE, false);
});
afterAll(() => renderer.dispose());

const modelOf = (id: string): ReviewModel => {
  const model = REVIEW_MODELS.find((m) => m.id === id);
  if (!model) throw new Error(`no review model ${id}`);
  return model;
};
const rigOf = (figure: ReviewFigure) => figure.root.children[0] as THREE.Object3D;
const heightOf = (rig: THREE.Object3D, bone: string) => {
  let y = Number.NaN;
  rig.updateMatrixWorld(true);
  rig.traverse((o) => {
    if (o.name.replaceAll('.', '') === bone) y = o.getWorldPosition(new THREE.Vector3()).y;
  });
  return y;
};

// Scenario: Proportions of every walking figure
describe('Proportions of every walking figure', () => {
  const walkers = REVIEW_MODELS.filter(
    (m) => m.gait && (m.body.type === 'chassis' || (m.body.type === 'kit' && isLean(m.body.id))),
  );
  test.each(walkers.map((m) => [m.id, m] as const))('%s', async (_, model) => {
    const figure = await createReviewFigure(model);
    try {
      const rig = rigOf(figure);
      // Before a clip plays the bones stand in the rest pose.
      const drawn = lean.crown * rig.scale.y;
      const kind = 'kind' in model.body ? model.body.kind : null;
      if (kind && kind in KIND_SIZE)
        expect(drawn / (PLAYER_HEIGHT * KIND_SIZE[kind as keyof typeof KIND_SIZE])).toBeCloseTo(1, 1);
      expect(Math.abs(drawn / model.height - 1)).toBeLessThanOrEqual(0.02);
      const hip = heightOf(rig, 'upperlegl') / drawn;
      expect(hip).toBeGreaterThanOrEqual(0.46);
      expect(hip).toBeLessThanOrEqual(0.54);
      expect((lean.crown - lean.chin) / lean.crown).toBeLessThanOrEqual(0.16);
    } finally {
      figure.dispose();
    }
  });
});

// Scenario: Cost of a crowd
test.each([...new Set(DONE.flatMap(([, kits]) => Object.values(kits)))])(
  'Cost of a crowd: 60 of %s take as many draw calls as one',
  async (id) => {
    const model = modelOf(id);
    if (model.body.type !== 'kit') throw new Error(`${id} is no kit`);
    const batches = new FigureBatches();
    const kits = new EnemyKits(batches, 60, () => {});
    const scene = new THREE.Scene();
    scene.add(batches.group, new THREE.HemisphereLight());
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.set(0, 20, 20);
    camera.lookAt(0, 0, 0);
    const figure = await createReviewFigure(model);
    try {
      await kits.prepare(model.body.zone);
      const bones: THREE.Bone[] = [];
      rigOf(figure).traverse((o) => {
        if (o instanceof THREE.Bone) bones.push(o);
      });
      const rig = { bones, lean: new THREE.Object3D(), mesh: new THREE.Mesh() };
      const body = kits.attach(rig as never, id, 0);
      if (!body) throw new Error(`${id} did not load`);
      const draws = async (count: number) => {
        batches.begin();
        for (let i = 0; i < count; i++) batches.pushFigure(body.parts, 0, 0);
        batches.end();
        await new Promise(requestAnimationFrame);
        renderer.info.reset();
        renderer.render(scene, camera);
        return renderer.info.render.drawCalls;
      };
      const one = await draws(1);
      expect(one).toBeGreaterThan(0);
      expect(await draws(60)).toBe(one);
    } finally {
      figure.dispose();
      kits.dispose();
      batches.dispose();
    }
  },
);

/** What the game camera sees of a figure that walks towards `yaw`: one byte per pixel. */
async function outline(figure: ReviewFigure, camera: THREE.Camera, yaw: number): Promise<Uint8Array> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACK);
  scene.add(figure.root);
  rigOf(figure).rotation.y = yaw;
  figure.play('move');
  for (let i = 0; i < 36; i++) figure.update(1 / 60);
  await renderer.compileAsync(scene, camera);
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  const flat = document.createElement('canvas');
  flat.width = flat.height = SIZE;
  const g = flat.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.drawImage(renderer.domElement as HTMLCanvasElement, 0, 0);
  const { data } = g.getImageData(0, 0, SIZE, SIZE);
  const mask = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < mask.length; i++)
    mask[i] = (data[i * 4] ?? 0) > 200 && (data[i * 4 + 1] ?? 0) < 60 && (data[i * 4 + 2] ?? 0) > 200 ? 0 : 1;
  scene.remove(figure.root);
  return mask;
}

// Scenario: Outlines differ
test.each(DONE)('Outlines differ: %s', async (place, kits) => {
  const roles = [...new Set(Object.values(kits))];
  const rig = createCameraRig(16 / 9, { testMode: true });
  rig.snap(0, 0);
  const camera = rig.camera as THREE.PerspectiveCamera;
  // The same view, enlarged around the figure.
  const [w, h] = [16 * 130, 9 * 130];
  camera.setViewOffset(w, h, w / 2 - SIZE / 2, h / 2 - SIZE * 0.6, SIZE, SIZE);
  camera.updateProjectionMatrix();
  const yaws = [0.5, 2.1, 3.7, 5.2];
  const seen = new Map<string, Uint8Array[]>();
  for (const id of roles) {
    const figure = await createReviewFigure(modelOf(id));
    const masks: Uint8Array[] = [];
    for (const yaw of yaws) masks.push(await outline(figure, camera, yaw));
    figure.dispose();
    seen.set(id, masks);
  }
  if (shots) await sheet([...seen], `${shots}/outlines-${place.replace('Sector ', '')}.png`);
  for (const [id, masks] of seen)
    for (const mask of masks) {
      const area = mask.reduce((sum, v) => sum + v, 0);
      expect(area, `${id} is in the picture`).toBeGreaterThan(900);
      // Nothing may be cut off, or the comparison would miss it.
      for (let i = 0; i < SIZE; i++) expect(mask[i] || mask[mask.length - 1 - i], id).toBe(0);
    }
  const rows: string[] = [];
  let least = 1;
  roles.forEach((a, i) => {
    for (const b of roles.slice(i + 1)) {
      const shares = yaws.map((_, k) => {
        const [p, q] = [seen.get(a)?.[k] as Uint8Array, seen.get(b)?.[k] as Uint8Array];
        let both = 0;
        let any = 0;
        for (let n = 0; n < p.length; n++) {
          if (p[n] && q[n]) both++;
          if (p[n] || q[n]) any++;
        }
        return 1 - both / any;
      });
      least = Math.min(least, ...shares);
      rows.push(`${a} / ${b}: ${shares.map((s) => s.toFixed(2)).join(' ')}`);
    }
  });
  console.info(rows.join('\n'));
  rig.dispose();
  expect(least, rows.join('\n')).toBeGreaterThanOrEqual(0.25);
});

/** The outlines side by side, for the eye. */
async function sheet(rows: [string, Uint8Array[]][], path: string): Promise<void> {
  const el = document.createElement('canvas');
  el.width = SIZE * rows.length;
  el.height = SIZE * 4;
  const g = el.getContext('2d') as CanvasRenderingContext2D;
  rows.forEach(([, masks], x) => {
    masks.forEach((mask, y) => {
      const img = g.createImageData(SIZE, SIZE);
      mask.forEach((v, i) => {
        img.data.fill(v ? 235 : 30, i * 4, i * 4 + 3);
        img.data[i * 4 + 3] = 255;
      });
      g.putImageData(img, x * SIZE, y * SIZE);
    });
  });
  document.body.append(el);
  await page.viewport(el.width + 20, el.height + 20);
  await page.screenshot({ element: el, path });
  el.remove();
}
