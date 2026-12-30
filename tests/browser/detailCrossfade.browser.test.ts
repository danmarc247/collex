/** Props and landmarks change their body over a band of distance. Drawn at a fixed place, only the distance moves. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { setInkTier } from '../../src/game/view/ink/look';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import { PROP_BAND } from '../../src/game/view/level/props/propDetail';
import { createProps } from '../../src/game/view/level/props/propsView';
import { loadMergedLandmarkTemplate } from '../../src/game/view/level/stations/landmarkAnchor';
import { createLandmark, farShape, LANDMARK_BAND } from '../../src/game/view/level/stations/landmarkFade';
import { TILESETS } from '../../src/game/view/level/tilesets';
import { buildLevel, type Level } from '../../src/sim/level';

const SIDE = 160;
/** Metres per frame of somebody who runs. */
const STEP = 0.13;
const palette = ZONE_PALETTES.corroded_noir;
let renderer: THREE.WebGPURenderer;

beforeAll(async () => {
  setInkTier('high');
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.shadowMap.enabled = true;
});
afterAll(() => {
  setInkTier('minimal');
  renderer.dispose();
});

interface Stage {
  /** The picture as if the camera were that far away. */
  at(metres: number): Promise<Uint8Array>;
  dispose(): void;
}

/** `reach`: metres around `spot` that fill the picture. `move` gets a camera at the wanted distance. */
function stage(
  things: THREE.Object3D[],
  spot: { x: number; z: number },
  reach: number,
  move: (camera: THREE.Camera) => void,
): Stage {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(1, 0, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(spot.x + 6, 14, spot.z + 3);
  sun.target.position.set(spot.x, 0, spot.z);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: 40 });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
    new THREE.MeshStandardNodeMaterial({ color: 0x999999 }),
  );
  floor.position.set(spot.x, -0.01, spot.z);
  floor.receiveShadow = true;
  scene.add(sun, sun.target, floor, new THREE.AmbientLight(0xffffff, 0.8), ...things);
  const camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0.1, 60);
  camera.position.set(spot.x + 12, 14, spot.z + 12);
  camera.lookAt(spot.x, reach * 0.4, spot.z);
  const eye = new THREE.PerspectiveCamera();
  const target = new THREE.RenderTarget(SIDE, SIDE);
  return {
    async at(metres) {
      eye.position.set(spot.x + metres, 0, spot.z);
      eye.lookAt(spot.x, 0, spot.z);
      eye.updateMatrixWorld();
      move(eye);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      const got = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIDE, SIDE);
      renderer.setRenderTarget(null);
      return Uint8Array.from(got as Uint8Array);
    },
    dispose() {
      target.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
    },
  };
}

/** How much two pictures differ, over all pixels. */
function change(a: Uint8Array, b: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs((a[i] as number) - (b[i] as number));
  return sum;
}

const isEmpty = (p: Uint8Array, i: number) => p[i] === 255 && p[i + 1] === 0 && p[i + 2] === 255;

async function walk(s: Stage, band: { start: number; end: number }) {
  // Pictures of the surface library may still arrive after the first frame.
  await s.at(band.start - 1);
  await vi.waitFor(async () => {
    const one = await s.at(band.start - 1);
    await new Promise((done) => setTimeout(done, 150));
    expect(change(one, await s.at(band.start - 1))).toBe(0);
  });
  const near = await s.at(band.start - 1);
  const far = await s.at(band.end + 1);
  const whole = change(near, far);
  let [before, most, holes, moved] = [near, 0, 0, 0];
  for (let d = band.start - 1; d <= band.end + 1; d += STEP) {
    const now = await s.at(d);
    const step = change(before, now);
    most = Math.max(most, step);
    if (step > 0) moved++;
    for (let i = 0; i < now.length; i += 4)
      if (isEmpty(now, i) && !isEmpty(near, i) && !isEmpty(far, i)) holes++;
    before = now;
  }
  return { whole, most, holes, moved, end: change(before, far) };
}

function props() {
  const level = {
    seed: 1,
    depth: 0,
    props: ['crate', 'barrel', 'ac_unit', 'terminal'].map((kind, i) => ({
      kind,
      x: (i % 2) * 1.6 - 0.8,
      z: Math.floor(i / 2) * 1.6 - 0.8,
      rot: 0,
    })),
  } as unknown as Level;
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true });
  const part = createProps({ ...level, tiles: [], w: 0, h: 0 } as Level, material, {}, false, palette);
  const batch = part.meshes.find((m) => m.name === 'props-kit-batched') as THREE.BatchedMesh;
  const s = stage([batch], { x: 0, z: 0 }, 2.4, (camera) => part.cull(camera, 0, 0, 16));
  return { part, batch, s };
}

async function landmark() {
  const level = buildLevel('tenement', 1, 0);
  const mark = await createLandmark(level, TILESETS.corroded_noir);
  const root = mark.root as THREE.LOD;
  root.autoUpdate = false;
  root.traverse((o) => {
    o.castShadow = true;
  });
  const s = stage([root], root.position, 3.2, (camera) => root.update(camera));
  return { mark, root, s };
}

describe('field props', () => {
  // Scenario: Walking away from a prop
  test('walking through the band changes at most a quarter of the difference per frame', async () => {
    const { part, s } = props();
    await s.at(PROP_BAND.start - 1);
    const programs = renderer.info.memory.programs;
    expect(programs).toBeGreaterThan(0);
    const got = await walk(s, PROP_BAND);
    expect(got.whole).toBeGreaterThan(10_000);
    expect(got.most / got.whole).toBeLessThan(0.25);
    expect(got.moved).toBeGreaterThan(15);
    expect(got.end).toBe(0);
    expect(got.holes).toBe(0);
    expect(renderer.info.memory.programs).toBe(programs);
    s.dispose();
    part.dispose();
  });

  // Scenario: Standing in the band
  test('standing in the band gives the same picture again, shadows included', async () => {
    const { part, s } = props();
    const half = (PROP_BAND.start + PROP_BAND.end) / 2;
    const first = await s.at(half);
    for (let i = 0; i < 3; i++) expect(change(await s.at(half), first)).toBe(0);
    s.dispose();
    part.dispose();
  });

  test('a prop that breaks in the band is gone with both bodies', async () => {
    const { part, batch, s } = props();
    await s.at((PROP_BAND.start + PROP_BAND.end) / 2);
    const shown = () => Array.from({ length: 8 }, (_, i) => batch.getVisibleAt(i)).filter(Boolean).length;
    expect(shown()).toBe(8);
    part.hide(0);
    expect(shown()).toBe(6);
    s.dispose();
    part.dispose();
  });
});

describe('landmark', () => {
  // Scenario: Walking away from a prop
  // Scenario: Walking away from a landmark
  test('it changes evenly over its wide band and has fewer triangles far away', async () => {
    const { mark, root, s } = await landmark();
    const [near, far] = root.levels.map(({ object }) => (object as THREE.Mesh).geometry);
    expect((far?.index?.count ?? 0) / (near?.index?.count ?? 1)).toBeLessThan(0.5);
    await s.at(LANDMARK_BAND.start - 1);
    const programs = renderer.info.memory.programs;
    expect(programs).toBeGreaterThan(0);
    const got = await walk(s, LANDMARK_BAND);
    expect(got.whole).toBeGreaterThan(5_000);
    expect(got.most / got.whole).toBeLessThan(0.25);
    expect(got.moved).toBeGreaterThan(60);
    expect(got.end).toBe(0);
    expect(got.holes).toBe(0);
    expect(renderer.info.memory.programs).toBe(programs);
    const half = (LANDMARK_BAND.start + LANDMARK_BAND.end) / 2;
    expect(change(await s.at(half), await s.at(half))).toBe(0);
    s.dispose();
    mark.dispose();
    expect(root.parent).toBeNull();
  });

  const FILES = Object.keys(import.meta.glob('/public/assets/landmarks/*.glb', { query: '?url' })).map((f) =>
    f.replace('/public', ''),
  );
  test('every landmark has a far body of the same size', async () => {
    expect(FILES.length).toBeGreaterThan(30);
    for (const file of FILES) {
      const near = (await loadMergedLandmarkTemplate(file))?.geometry as THREE.BufferGeometry;
      const far = await farShape(near);
      const corners = (g: THREE.BufferGeometry) => g.index?.count ?? g.getAttribute('position').count;
      expect(corners(far) / corners(near), file).toBeLessThan(0.45);
      const size = (g: THREE.BufferGeometry) => {
        g.computeBoundingBox();
        return (g.boundingBox as THREE.Box3).getSize(new THREE.Vector3());
      };
      expect(size(far).distanceTo(size(near)) / size(near).length(), file).toBeLessThan(0.06);
      expect(Object.keys(far.attributes).sort(), file).toEqual(Object.keys(near.attributes).sort());
      far.dispose();
    }
  });
});
