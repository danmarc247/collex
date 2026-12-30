/** openspec: asset-renewal, "Main bosses carry baked detail": what the low tiers fetch, and maps that do not come. */
import * as THREE from 'three/webgpu';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { createBossFigure } from '../../src/game/view/actors/bossFigure';
import { bossMapFiles } from '../../src/game/view/actors/bossMaps';
import {
  BOSS_MODELS,
  bossSpecForTileset,
  disposeBossModelCache,
  loadBossModel,
} from '../../src/game/view/actors/bossModels';
import type { CharacterRig } from '../../src/game/view/actors/character';
import { bossSkinFiles } from '../../src/game/view/actors/skin/maps';
import { placeFiles } from '../../src/game/view/level/placeFiles';
import { TILESET_IDS } from '../../src/game/view/level/tilesets';

const SIZE = 160;
const specs = [...new Map(Object.values(BOSS_MODELS).map((s) => [s.id, s])).values()];
/** Bosses whose maps are only detail: their paint is in the corners of the model. */
const DETAILED = specs.filter((s) => s.textured);
const mapsOf = (id: string) => [...bossSkinFiles(id), ...bossMapFiles(id)];

let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;
const asked: string[] = [];
/** Every address the loaders ask for passes here; `broken` ones lead nowhere. */
function watch(broken: readonly string[] = []) {
  asked.length = 0;
  THREE.DefaultLoadingManager.setURLModifier((url) => {
    asked.push(url);
    return broken.some((file) => url.endsWith(file)) ? `${url}.gone` : url;
  });
}
const askedFor = (files: readonly string[]) => files.filter((f) => asked.some((url) => url.endsWith(f)));

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
});
afterEach(() => {
  THREE.DefaultLoadingManager.setURLModifier(undefined as never);
  disposeBossModelCache();
});
afterAll(() => renderer.dispose());

/** The boss standing under one lamp, as red, green, blue, opacity per pixel. */
async function picture(template: NonNullable<Awaited<ReturnType<typeof loadBossModel>>>) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const lamp = new THREE.DirectionalLight(0xffffff, 3);
  lamp.position.set(1, 3, 2);
  scene.add(lamp, new THREE.AmbientLight(0xffffff, 1));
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
  // The first frames may miss what is still on its way to the graphics card.
  for (let i = 0; i < 8; i++) {
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
  }
  const copy = document.createElement('canvas');
  copy.width = copy.height = SIZE;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, 0, 0);
  figure.dispose();
  return g.getImageData(0, 0, SIZE, SIZE).data;
}
/** Pixels that differ by more than the rounding of a colour. */
const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
  a.reduce((n, v, i) => n + (Math.abs(v - (b[i] as number)) > 6 ? 1 : 0), 0);
const covered = (a: Uint8ClampedArray) => a.reduce((n, v, i) => n + (i % 4 === 0 && v > 20 ? 1 : 0), 0);

// Scenario: Low tier
describe('Low tier', () => {
  test('a Zone on the low tier does not list the detail maps of its boss', async () => {
    let checked = 0;
    for (const id of TILESET_IDS) {
      const boss = bossSpecForTileset(id);
      if (!boss.textured) continue;
      const names = async (tier: 'low' | 'mid') => (await placeFiles(id, tier)).join(' ');
      const low = await names('low');
      if (!low.includes(boss.id)) continue;
      checked++;
      for (const file of bossSkinFiles(boss.id)) {
        expect(low, `${id} low`).not.toContain(file);
        expect(await names('mid'), `${id} mid`).toContain(file);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  test.each(DETAILED.map((s) => [s.id, s] as const))(
    '%s: its maps are not fetched, and its shade comes from the colour of its corners',
    async (id, spec) => {
      watch();
      const template = await loadBossModel(spec, false);
      if (!template) throw new Error(`${id} did not load`);
      expect(askedFor([`${id}.glb`])).toHaveLength(1);
      expect(askedFor(mapsOf(id))).toEqual([]);

      // The fourth number of a corner is its shade: taken away, the boss comes out lighter.
      const shaded = await picture(template);
      const shades: THREE.BufferAttribute[] = [];
      template.root.traverse((o) => {
        const colour = (o as THREE.Mesh).geometry?.getAttribute('color');
        if (colour?.itemSize === 4) shades.push(colour as THREE.BufferAttribute);
      });
      expect(shades.length).toBeGreaterThan(0);
      for (const colour of shades) {
        for (let i = 0; i < colour.count; i++) colour.setW(i, 1);
        colour.needsUpdate = true;
      }
      const flat = await picture(template);
      expect(differ(await picture(template), flat), 'the same picture twice').toBe(0);
      expect(differ(shaded, flat)).toBeGreaterThan(200);
    },
  );
});

// Scenario: Maps do not load
describe('Maps do not load', () => {
  test.each(DETAILED.map((s) => [s.id, s] as const))(
    '%s: it still appears, drawn as on the low tier',
    async (id, spec) => {
      const low = await loadBossModel(spec, false);
      if (!low) throw new Error(`${id} did not load`);
      const asLow = await picture(low);
      watch(bossSkinFiles(id));
      const failed = await loadBossModel(spec, true);
      expect(failed, 'it appears').not.toBeNull();
      expect(askedFor(bossSkinFiles(id))).toHaveLength(2);
      const seen = await picture(failed as NonNullable<typeof failed>);
      expect(covered(seen)).toBeGreaterThan(300);
      expect(differ(await picture(low), asLow), 'the same picture twice').toBe(0);
      expect(differ(seen, asLow)).toBeLessThan(20);
    },
  );

  test.each(specs.filter((s) => s.painted).map((s) => [s.id, s] as const))(
    '%s: with its whole paint gone it still appears, with a material that draws',
    async (id, spec) => {
      watch(bossMapFiles(id));
      const template = await loadBossModel(spec);
      expect(template, 'it appears').not.toBeNull();
      expect(askedFor(bossMapFiles(id))).toHaveLength(3);
      expect(covered(await picture(template as NonNullable<typeof template>))).toBeGreaterThan(300);
    },
  );
});
