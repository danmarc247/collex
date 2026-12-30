/**
 * An attack marker reads on every ground: measured in the finished picture, with the tone mapping
 * of the game, as the contrast between the marker's outline and the ground under it.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { LOOK } from '../../src/engine/look';
import { DECAL, DecalBatch, type DecalSpec, decalSpec } from '../../src/game/view/fx/decals';
import { PAL, TELEGRAPH } from '../../src/game/view/fx/fx-tuning';
import { viewTime } from '../../src/game/view/fx/shared';
import { Trails } from '../../src/game/view/fx/trails';

const W = 400;
const H = 280;
/** Pixels per metre; the play camera shows about as many. */
const SCALE = 40;
let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;
const camera = new THREE.OrthographicCamera(
  -W / 2 / SCALE,
  W / 2 / SCALE,
  H / 2 / SCALE,
  -H / 2 / SCALE,
  0.1,
  50,
);
camera.position.set(0, 20, 0);
camera.up.set(0, 0, -1);
camera.lookAt(0, 0, 0);

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
});
afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

const GROUNDS = {
  'red paint': PAL.crimson,
  'yellow paint': PAL.amber,
  'ochre paint': PAL.ochre,
  'cyan paint': PAL.cyan,
  'white paint': 0xe8e8e8,
  'dark floor': 0x17191d,
  // Lit floors of the tilesets with their own key light (lights/keyTints.ts), measured in the finished picture.
  'triptych floor': 0x454545,
  'prism floor': 0x962f2b,
  'bright prism floor': 0xd25443,
  'cortex floor': 0x3c3438,
  'outpost V floor': 0x434142,
  'bloom floor': 0x453882,
  'resin floor': 0x713d16,
  'resin drops under a lamp': 0xd0a560,
  'vellum floor': 0xe4e3df,
  'crimson ink on vellum': 0xb02a44,
} as const;

type Picture = (x: number, z: number) => number;

/** Relative luminance, 0 to 1, of the picture at a place on the floor. */
async function shoot(scene: THREE.Scene): Promise<Picture> {
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  const copy = document.createElement('canvas');
  copy.width = W;
  copy.height = H;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, 0, 0);
  const px = g.getImageData(0, 0, W, H).data;
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return (x, z) => {
    const i = (Math.round(H / 2 + z * SCALE) * W + Math.round(W / 2 + x * SCALE)) * 4;
    const at = (k: number) => lin((px[i + k] ?? 0) / 255);
    return 0.2126 * at(0) + 0.7152 * at(1) + 0.0722 * at(2);
  };
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Places on the outline, each with the direction to the inside. */
type Outline = { x: number; z: number; inX: number; inZ: number }[];
const circle = (R: number, from = -Math.PI, to = Math.PI): Outline =>
  Array.from({ length: 80 }, (_, i) => {
    const a = from + ((i + 0.5) / 80) * (to - from);
    return { x: Math.sin(a) * R, z: Math.cos(a) * R, inX: -Math.sin(a), inZ: -Math.cos(a) };
  });

const SHAPES: { name: string; set: Partial<DecalSpec>; outline: Outline }[] = [
  { name: 'circle', set: { shape: DECAL.disk, sx: 2.2, sz: 2.2 }, outline: circle(2.2) },
  { name: 'small circle', set: { shape: DECAL.disk, sx: 0.6, sz: 0.6 }, outline: circle(0.6) },
  {
    name: 'cone',
    set: { shape: DECAL.sector, sx: 3, sz: 3, arc: 1.6 },
    outline: [
      ...circle(3, -0.7, 0.7),
      ...[-0.8, 0.8].flatMap((a) =>
        Array.from({ length: 30 }, (_, i) => {
          const r = 0.8 + i * 0.07;
          const side = Math.sign(a);
          return {
            x: Math.sin(a) * r,
            z: Math.cos(a) * r,
            inX: -side * Math.cos(a),
            inZ: side * Math.sin(a),
          };
        }),
      ),
    ],
  },
  {
    name: 'lane',
    set: { shape: DECAL.line, sx: 0.55, sz: 3 },
    outline: [-1, 1].flatMap((side) =>
      Array.from({ length: 60 }, (_, i) => ({ x: side * 0.55, z: -2.7 + i * 0.09, inX: -side, inZ: 0 })),
    ),
  },
];

describe.each(SHAPES)('$name', ({ set, outline }) => {
  test.each(Object.entries(GROUNDS))('its outline stands out from %s at least 3 to 1', async (_name, hex) => {
    const batch = new DecalBatch(4, false, 'test', TELEGRAPH.color, TELEGRAPH.stripe);
    for (const light of [0.5, 1.6]) {
      const scene = new THREE.Scene();
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicNodeMaterial());
      ground.material.color.setHex(hex).multiplyScalar(light);
      ground.rotateX(-Math.PI / 2);
      scene.add(ground, batch.mesh);
      batch.begin();
      batch.end();
      const bare = await shoot(scene);
      // The faintest moment of a marker: it has just appeared.
      batch.begin();
      batch.push({
        ...decalSpec(),
        y: 0.035,
        alpha: TELEGRAPH.alpha * 0.75,
        fill: 0,
        stripes: 1,
        inner: 0.05,
        ...set,
      });
      batch.end();
      const marked = await shoot(scene);
      const best = outline.map(({ x, z, inX, inZ }) => {
        let top = 1;
        for (let d = 0; d <= 0.3; d += 0.5 / SCALE) {
          const px = x + inX * d;
          const pz = z + inZ * d;
          top = Math.max(top, contrast(marked(px, pz), bare(px, pz)));
        }
        return top;
      });
      best.sort((a, b) => a - b);
      // One place in twenty may fall on the seam of two stripes.
      expect(best[Math.floor(best.length / 20)], `light ${light}`).toBeGreaterThanOrEqual(3);
      ground.geometry.dispose();
      ground.material.dispose();
      batch.mesh.removeFromParent();
    }
    batch.dispose();
  });
});

test('the marker ends where the hit ends, and nothing is drawn outside', async () => {
  const batch = new DecalBatch(4, false, 'test', TELEGRAPH.color, TELEGRAPH.stripe);
  const scene = new THREE.Scene();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicNodeMaterial());
  ground.material.color.setHex(0xe8e8e8);
  ground.rotateX(-Math.PI / 2);
  scene.add(ground, batch.mesh);
  batch.begin();
  batch.end();
  const bare = await shoot(scene);
  batch.begin();
  batch.push({ ...decalSpec(), y: 0.035, alpha: 0.85, fill: 1, stripes: 1, sx: 2.2, sz: 2.2 });
  batch.end();
  const marked = await shoot(scene);
  for (const { x, z } of circle(2.2 + 1.5 / SCALE)) expect(marked(x, z)).toBeCloseTo(bare(x, z), 2);
  // The outline begins right there: within the first three pixels inside.
  for (const { x, z, inX, inZ } of circle(2.2)) {
    const near = [1, 2, 3].map((px) => {
      const at = [x + (inX * px) / SCALE, z + (inZ * px) / SCALE] as const;
      return contrast(marked(...at), bare(...at));
    });
    expect(Math.max(...near)).toBeGreaterThan(3);
  }
  batch.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
});

test('the stripes of a marker crawl, and stand still with reduced motion', async () => {
  const batch = new DecalBatch(4, false, 'test', TELEGRAPH.color, TELEGRAPH.stripe);
  const scene = new THREE.Scene();
  scene.add(batch.mesh);
  batch.begin();
  batch.push({ ...decalSpec(), y: 0.035, alpha: 0.85, fill: 1, stripes: 1, sx: 2.2, sz: 2.2 });
  batch.end();
  const grid = Array.from({ length: 400 }, (_, i) => [
    ((i % 20) - 9.5) * 0.15,
    (Math.floor(i / 20) - 9.5) * 0.15,
  ]);
  const changed = async () => {
    viewTime.value = 0;
    const before = await shoot(scene);
    viewTime.value = 0.3;
    const after = await shoot(scene);
    return grid.filter(([x = 0, z = 0]) => Math.abs(before(x, z) - after(x, z)) > 0.01).length;
  };
  expect(await changed()).toBeGreaterThan(20);
  batch.still.value = 1;
  expect(await changed()).toBe(0);
  viewTime.value = 0;
  batch.dispose();
});

// Scenario: Reaction and contrast in play
test.each([
  ['effects in motion', false],
  ['reduced motion', true],
])('%s: overlapping effects of the player never hide the marker of an elite', async (_name, calm) => {
  const marks = new DecalBatch(4, false, 'test', TELEGRAPH.color, TELEGRAPH.stripe);
  const effects = new DecalBatch(16, true, 'effects');
  const scene = new THREE.Scene();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicNodeMaterial());
  ground.material.color.setHex(0x17191d);
  ground.rotateX(-Math.PI / 2);
  scene.add(ground, marks.mesh, effects.mesh);
  const trails = new Trails();
  // A burst at once: two swings, a critical kill of an elite, a dodge that pays and a combo.
  trails.swing(0, 1.6, Math.PI, 2, 3, 'rebar_halberd', 0);
  trails.swing(0, 1.6, Math.PI, 1.6, 2.4, 'shock_baton', 0);
  trails.shock('elite', 0.4, 0, 2, 0, calm);
  trails.shock('static', 0.4, 0, 1.1, 0, calm);
  trails.shock('dodge', 0, 1.6, 1, 0, calm);
  trails.shock('precise', 0, 1.6, 1, 0, calm);
  trails.shock('overload', 0.4, 0, 3, 0, calm);
  const outline = circle(2.2);
  /** Share of the outline that stands out 3 to 1 from the same picture without the marker. */
  const readable = async (time: number) => {
    const shot = async (marked: boolean) => {
      marks.begin();
      if (marked)
        marks.push({
          ...decalSpec(),
          y: 0.035,
          alpha: TELEGRAPH.alpha,
          fill: time / 0.65,
          stripes: 1,
          inner: 0.05,
          sx: 2.2,
          sz: 2.2,
        });
      marks.end();
      effects.begin();
      trails.update(time, effects);
      effects.end();
      return shoot(scene);
    };
    const bare = await shot(false);
    const marked = await shot(true);
    const clear = outline.filter(({ x, z, inX, inZ }) => {
      for (let d = 0; d <= 0.3; d += 0.5 / SCALE)
        if (contrast(marked(x + inX * d, z + inZ * d), bare(x + inX * d, z + inZ * d)) >= 3) return true;
      return false;
    });
    return clear.length / outline.length;
  };
  // An elite warns for 0.65 s: half the outline shows under the brightest burst, all of it well before the blow.
  for (const time of [0.02, 0.1, 0.2]) expect(await readable(time), `${time} s`).toBeGreaterThanOrEqual(0.5);
  for (const time of [0.3, 0.4, 0.5, 0.6])
    expect(await readable(time), `${time} s`).toBeGreaterThanOrEqual(0.95);
  marks.dispose();
  effects.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
});
