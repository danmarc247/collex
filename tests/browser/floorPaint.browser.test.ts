/** Floor paint as drawn by the graphics card (`floor-paint-look`): outline, rim, scrapes, drying. */
import { positionWorld, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY, type TierName } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createLevelView } from '../../src/game/view/level';
import { PaintLayer } from '../../src/game/view/level/paint/paintLayer';
import { PAINT } from '../../src/game/view/level/tuning';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';
import { Paint, type SimEvent } from '../../src/sim/world/events';

const SIDE = 800;
/** Metres shown; one pixel is 5 mm. */
const VIEW_M = 4;
const kill = { x: 100, z: 100, angle: 0, radius: 2, streak: 2.6, kill: true as const };

let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
});
afterAll(() => renderer.dispose());

type Channel = 'coverage' | 'color' | 'roughness';

/** Renders one value of the paint on a flat floor from above and returns its pixels. */
async function look(tier: TierName, channel: Channel, seconds = 0, at = { x: 100, z: 100 }) {
  const layer = new PaintLayer(150, 150, tier);
  layer.splat(kill, Paint.CRIMSON);
  while (layer.busy) layer.flush(5);
  layer.flush(5 + seconds);
  const scene = new THREE.Scene();
  const material = new THREE.MeshBasicNodeMaterial();
  const nodes = layer.shade(positionWorld.xz, true);
  material.colorNode =
    channel === 'color' ? nodes.color : vec3(channel === 'coverage' ? nodes.coverage : nodes.roughness);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), material);
  floor.position.set(100, 0, 100);
  scene.add(floor);
  const half = VIEW_M / 2;
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20);
  camera.position.set(at.x, 10, at.z);
  camera.up.set(0, 0, -1);
  camera.lookAt(at.x, 0, at.z);
  const target = new THREE.RenderTarget(SIDE, SIDE, { type: THREE.UnsignedByteType });
  renderer.setRenderTarget(target);
  await renderer.renderAsync(scene, camera);
  const data = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIDE, SIDE)) as Uint8Array;
  renderer.setRenderTarget(null);
  target.dispose();
  material.dispose();
  layer.dispose();
  return data;
}

const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

describe('floor paint', () => {
  // Scenario: Edge on the largest level
  test.each([
    ['mid', 0.08],
    ['high', 0.04],
  ] as const)('%s goes from bare floor to pigment within the limit', async (tier, limit) => {
    const px = await look(tier, 'coverage');
    const widths: number[] = [];
    for (let row = 60; row < SIDE - 60; row += 10) {
      const at = (i: number) => (px[(row * SIDE + i) * 4] ?? 0) / 255;
      // The first paint from the left: the outline of the pool.
      let i = 0;
      while (i < SIDE && at(i) < 0.06) i++;
      if (i === 0 || i >= SIDE - 60) continue;
      let j = i;
      while (j < SIDE && at(j) < 0.7) j++;
      widths.push(((j - i) * VIEW_M) / SIDE);
    }
    expect(widths.length).toBeGreaterThan(20);
    expect(median(widths)).toBeLessThanOrEqual(limit);
  });

  // Scenario: Rim and middle
  test('the rim is darker than the middle, and the middle lets the floor through', async () => {
    const cover = await look('high', 'coverage');
    const color = await look('high', 'color');
    const rim: number[] = [];
    const middle: number[] = [];
    let open = 0;
    for (let row = 200; row < 600; row += 4) {
      let i = 0;
      while (i < SIDE && (cover[(row * SIDE + i) * 4] ?? 0) < 200) i++;
      if (i > SIDE / 2) continue;
      rim.push(color[(row * SIDE + i + 2) * 4] ?? 0);
      for (let k = i + 60; k < i + 160; k += 5) {
        middle.push(color[(row * SIDE + k) * 4] ?? 0);
        if ((cover[(row * SIDE + k) * 4] ?? 0) < 235) open++;
      }
    }
    expect(rim.length).toBeGreaterThan(40);
    expect(median(rim)).toBeLessThan(median(middle) * 0.8);
    expect(open / middle.length).toBeGreaterThan(0.1);
  });

  // Scenario: Drying
  test('old paint is rougher and keeps its outline', async () => {
    const fresh = await look('high', 'roughness');
    const old = await look('high', 'roughness', PAINT.drySeconds + 2);
    const mid = (SIDE * (SIDE / 2) + SIDE / 2) * 4;
    expect(old[mid] ?? 0).toBeGreaterThan((fresh[mid] ?? 0) + 25);
    expect(await look('high', 'coverage', PAINT.drySeconds + 2)).toEqual(await look('high', 'coverage'));
  });
});

const shots = import.meta.env.VITE_REVIEW_SHOTS;
const W = 1280;
const H = 720;

/** One fight on the floor of a Zone: overlapping kills in several colours, swings and a pool. */
function fight(x: number, z: number): SimEvent[] {
  const throwOf = (dx: number, dz: number, paint: number, angle: number, radius: number): SimEvent => ({
    type: 'splat',
    x: x + dx,
    z: z + dz,
    radius,
    paint: paint as 1,
    angle,
    streak: radius * 1.3,
    kill: true,
  });
  return [
    throwOf(-3.2, -1.2, Paint.CRIMSON, 0.4, 2.1),
    throwOf(2.6, -1.8, Paint.CRIMSON, -0.6, 1.6),
    throwOf(3.4, 1.7, Paint.CYAN, 2.4, 1.7),
    throwOf(-2, 2.2, Paint.AMBER, 0.9, 1.5),
    throwOf(-0.6, 0.2, Paint.CRIMSON, 1.6, 1.8),
    { type: 'splat', x: x + 0.4, z: z + 3, radius: 0.5, paint: Paint.OCHRE, angle: 0.3, streak: 4 },
    { type: 'splat', x: x + 5, z: z - 0.4, radius: 0.5, paint: Paint.VOID, angle: 0, streak: 0 },
  ];
}

describe.skipIf(!shots)('pictures', () => {
  test.each(['corroded_noir', 'white_void', 'schematic_vellum', 'polarized_prism', 'silver_static'])(
    'paint on the floor of %s',
    async (zone) => {
      await page.viewport(W + 32, H + 32);
      const sim = createSim({ scene: 'stacks', seed: 7, skipPrologue: true }) as SimInternal;
      debugTravel(sim, zone);
      const scene = new THREE.Scene();
      const rig = createCameraRig(W / H, { testMode: true });
      const quality = { ...QUALITY.mid, rainStreaks: 0 };
      renderer.setSize(W, H);
      applyLook(renderer);
      const ctx = { scene, renderer, quality, camera: rig.camera, testMode: false, reducedMotion: false };
      const pipeline = createPipeline(renderer, scene, rig.camera, quality);
      const level = createLevelView(ctx, sim);
      await level.ready;
      const room = sim.level.rooms.find((r) => r.kind === 'start') ?? sim.level.rooms[0];
      if (!room) throw Error('no room');
      const focus = { x: sim.level.start.x, z: sim.level.start.z };
      const frame = (time: number, dt = 1 / 60) => ({
        focus,
        alpha: 1,
        time,
        tick: 1,
        dt,
        azimuth: rig.azimuth,
      });
      level.update(sim, fight(focus.x, focus.z), frame(10));
      for (const [name, wait] of [
        ['warm-up', 1],
        ['new', 2],
        ['old', 40],
      ] as const) {
        for (let i = 0; i < 12; i++) level.update(sim, [], frame(10 + wait, 0.5));
        rig.snap(focus.x, focus.z);
        rig.update(focus, null, 1 / 60, 1);
        // Materials compile over several frames; the picture waits for all of them.
        for (let i = 0; i < 25; i++) {
          await new Promise((done) => setTimeout(done, 30));
          await new Promise(requestAnimationFrame);
          pipeline.render();
        }
        if (name === 'warm-up') continue;
        const copy = document.createElement('canvas');
        copy.width = W;
        copy.height = H;
        const g = copy.getContext('2d') as CanvasRenderingContext2D;
        g.drawImage(renderer.domElement, 0, 0, W, H);
        await commands.writeFile(
          `${shots}/paint-${zone}-${name}.png`,
          copy.toDataURL().split(',')[1] ?? '',
          'base64',
        );
      }
      level.dispose();
      rig.dispose();
      destroySim(sim);
    },
  );
});
