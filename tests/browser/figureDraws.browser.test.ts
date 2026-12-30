/** A figure drawn in one go looks like its parts drawn one by one, and costs one call and one for its shadow. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createFinishes } from '../../src/game/view/actors/enemyMesh';
import { FigureBatches, type FigurePart } from '../../src/game/view/actors/figureBatches';
import type { Finish } from '../../src/game/view/actors/finish';
import type { Joint } from '../../src/game/view/actors/jointedBatch';
import { inked } from '../../src/game/view/ink/hatch';

const SIZE = 192;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.shadowMap.enabled = true;
  await renderer.init();
});
afterAll(() => renderer.dispose());

const JOINTS: readonly Joint[] = [
  {
    key: 'torso',
    geometry: new THREE.CylinderGeometry(0.4, 0.3, 0.8, 6),
    finish: 'dark',
    copies: 1,
    castShadow: true,
  },
  {
    key: 'helm',
    geometry: new THREE.OctahedronGeometry(0.3, 1),
    finish: 'plate',
    copies: 1,
    castShadow: true,
  },
  {
    key: 'arm',
    geometry: new THREE.BoxGeometry(0.2, 0.9, 0.2),
    finish: 'plate',
    copies: 2,
    castShadow: false,
  },
  {
    key: 'eye',
    geometry: new THREE.BoxGeometry(0.4, 0.12, 0.2),
    finish: 'optic',
    copies: 1,
    castShadow: false,
  },
];
const COLORS: Record<Finish, number> = { dark: 0x4a5566, plate: 0xb08a50, optic: 0x18e0d0 };

/** Parts of a figure at `x`, turned and stretched as the bones of an enemy do. */
function figure(x: number): FigurePart[] {
  const node = new THREE.Object3D();
  node.position.set(x, 0.9, 0);
  node.rotation.set(0.2, 0.6 + x, 0.1);
  node.scale.set(1.1, 0.9, 0.8);
  node.updateMatrixWorld(true);
  const at = (px: number, py: number, pz: number, rz = 0) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)),
      new THREE.Vector3(1, 1.2, 0.7),
    );
  const part = (key: string, finish: Finish, local: THREE.Matrix4): FigurePart => ({
    key,
    node,
    local,
    color: new THREE.Color(COLORS[finish]),
  });
  return [
    part('torso', 'dark', at(0, 0, 0)),
    part('helm', 'plate', at(0, 0.8, 0)),
    part('arm', 'plate', at(-0.55, 0, 0, 0.3)),
    part('arm', 'plate', at(0.55, 0, 0, -0.3)),
    part('eye', 'optic', at(0, 0.8, 0.3)),
  ];
}

function onePartEach(): FigureBatches {
  const b = new FigureBatches();
  const finishes = createFinishes();
  finishes.optic.emissiveNode = THREE.TSL.instanceColor.mul(1.6);
  // A figure drawn in one go has the drawn look, so its parts need it as well.
  for (const finish of Object.values(finishes)) inked(finish);
  for (const j of JOINTS)
    b.add({
      key: j.key,
      geometry: j.geometry,
      material: finishes[j.finish],
      capacity: 4 * j.copies,
      tinted: true,
      castShadow: j.castShadow,
      lamp: j.finish === 'optic',
    });
  return b;
}
function inOneGo(): FigureBatches {
  const b = new FigureBatches();
  b.addFigure({ key: 'whole', joints: JOINTS, finishes: createFinishes(), figures: 4 });
  return b;
}

async function shot(b: FigureBatches, hidden = 0, bothShadows = true) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x202428);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  scene.add(sun, new THREE.HemisphereLight(0x8899bb, 0x443322, 1));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardNodeMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor, b.group);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
  camera.position.set(0, 5, 6);
  camera.lookAt(0, 0.8, 0);
  b.begin();
  for (const x of [-1.2, 1.2]) b.pushFigure(figure(x), hidden, 0.3, 0, 0, bothShadows || x < 0);
  b.end();
  const target = new THREE.RenderTarget(SIZE, SIZE);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const triangles = renderer.info.render.triangles;
  const draws = renderer.info.render.drawCalls;
  const px = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Uint8Array;
  renderer.setRenderTarget(null);
  target.dispose();
  floor.geometry.dispose();
  floor.material.dispose();
  sun.dispose();
  b.dispose();
  return { px, draws, triangles };
}

/** Share of pixels that differ by more than `by` of 255 in any channel. */
function differs(a: Uint8Array, b: Uint8Array, by: number): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(...[0, 1, 2].map((c) => Math.abs((a[i + c] as number) - (b[i + c] as number))));
    if (d > by) n++;
  }
  return n / (a.length / 4);
}

test.each([0, 0.5, 0.9])('drawn in one go it looks the same, %f of it cloaked', async (hidden) => {
  const parts = await shot(onePartEach(), hidden);
  const whole = await shot(inOneGo(), hidden);
  const nothing = await shot(new FigureBatches());
  expect(differs(parts.px, nothing.px, 6), 'the figures are in the picture').toBeGreaterThan(
    hidden ? 0.004 : 0.05,
  );
  expect(differs(parts.px, whole.px, 6)).toBeLessThan(0.0005);
});

test('two figures of five parts cost one draw call and one for the shadow', async () => {
  const nothing = await shot(new FigureBatches());
  const parts = await shot(onePartEach());
  const whole = await shot(inOneGo());
  expect(parts.draws - nothing.draws).toBe(6);
  expect(whole.draws - nothing.draws).toBe(2);
});

test('the shadow pass only submits the nearest eligible figures', async () => {
  const full = await shot(inOneGo());
  const near = await shot(inOneGo(), 0, false);
  const empty = await shot(new FigureBatches());
  expect(near.triangles - empty.triangles).toBe((full.triangles - empty.triangles) * 0.75);
  expect(differs(full.px, near.px, 6)).toBeLessThan(0.05);
});
