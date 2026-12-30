/** The last arena opens onto daylight behind its dark floor, and nothing changes on the floor (six-boss-archetypes). */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createLevelView } from '../../src/game/view/level';
import { HALL } from '../../src/game/view/level/finaleHall/layout';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';
import { CHAMBER_RADIUS, FINALE_CHAIR } from '../../src/sim/level/wetRoomFinale';

const W = 480;
const H = 270;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.info.autoReset = false;
  renderer.setSize(W, H);
  applyLook(renderer);
});
afterAll(() => renderer.dispose());

/** The level alone, with the camera over `focus`; `time` is the clock of the air. */
async function open(place: string, tier: 'low' | 'mid', reducedMotion = false, smooth = true) {
  const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  expect(debugTravel(sim, place)).toBe(true);
  const scene = new THREE.Scene();
  const rig = createCameraRig(W / H, { testMode: true });
  // No rain and no drifting dust: only the hall may differ between two pictures.
  const quality = { ...QUALITY[tier], rainStreaks: 0, ...(smooth ? {} : { fxaa: false, msaaSamples: 0 }) };
  const ctx = { scene, renderer, quality, camera: rig.camera, testMode: true, reducedMotion };
  const pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const level = createLevelView(ctx, sim);
  await level.ready;
  const picture = async (focus: { x: number; z: number }, time = 1) => {
    const frame = { focus, alpha: 1, time, tick: 1, dt: 1 / 60, azimuth: rig.azimuth };
    rig.snap(focus.x, focus.z);
    rig.update(focus, null, frame.dt, 1);
    // The lamps fade to the new place first; a fade between two pictures would count as a change.
    for (let i = 0; i < 20; i++) level.update(sim, [], { ...frame, dt: 1 });
    level.update(sim, [], frame);
    await new Promise(requestAnimationFrame);
    renderer.info.reset();
    pipeline.render();
    const calls = renderer.info.render.drawCalls;
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(renderer.domElement, 0, 0, W, H);
    return { data: g.getImageData(0, 0, W, H).data, calls };
  };
  return {
    scene,
    camera: rig.camera,
    hall: scene.getObjectByName('finale_daylight'),
    picture,
    close() {
      level.dispose();
      rig.dispose();
      destroySim(sim);
    },
  };
}

/** Distance from the chair at which the ray through a pixel meets the floor. */
function onFloor(camera: THREE.PerspectiveCamera, px: number, py: number): number {
  const p = new THREE.Vector3((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(camera).sub(camera.position);
  const t = -camera.position.y / p.y;
  if (t <= 0) return Number.POSITIVE_INFINITY;
  return Math.hypot(
    camera.position.x + p.x * t - FINALE_CHAIR.x,
    camera.position.z + p.z * t - FINALE_CHAIR.z,
  );
}

/** Places near the wall all round, so that slabs stand behind, beside and in front of the player. */
const RIM = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({
  x: FINALE_CHAIR.x + (CHAMBER_RADIUS - 1) * Math.sin((k * Math.PI) / 4),
  z: FINALE_CHAIR.z + (CHAMBER_RADIUS - 1) * Math.cos((k * Math.PI) / 4),
}));

test.each([false, true])(
  'daylight stays outside the playable floor (edge smoothing %s)',
  async (smooth) => {
    const view = await open('wet_room_finale', 'mid', false, smooth);
    try {
      const hall = view.hall as THREE.Object3D;
      expect(hall).toBeDefined();
      let brightest = 0;
      let most = 0;
      for (const at of [FINALE_CHAIR, ...RIM]) {
        hall.visible = true;
        const shown = await view.picture(at);
        hall.visible = false;
        const bare = await view.picture(at);
        let sky = 0;
        let floor = 0;
        let moved = 0;
        let maxChange = 0;
        for (let py = 0; py < H; py += 2)
          for (let px = 0; px < W; px += 2) {
            const i = (py * W + px) * 4;
            const d = Math.max(
              ...[0, 1, 2].map((k) => Math.abs((shown.data[i + k] ?? 0) - (bare.data[i + k] ?? 0))),
            );
            if (onFloor(view.camera, px, py) < CHAMBER_RADIUS - 0.5) {
              floor++;
              if (d > 2) moved++;
              maxChange = Math.max(maxChange, d);
            } else if (d > 60) {
              sky++;
              brightest = Math.max(brightest, ...shown.data.slice(i, i + 3));
            }
          }
        most = Math.max(most, sky);
        expect(floor).toBeGreaterThan(1000);
        // FXAA samples neighbouring colours along an edge. Test geometry with that filter off,
        // and independently bound both the area and intensity of its fringe in the shipped view.
        const point = JSON.stringify(at);
        expect(moved, `floor pixels changed at ${point}`).toBeLessThanOrEqual(smooth ? 2 : 0);
        expect(maxChange, `largest floor change at ${point}`).toBeLessThanOrEqual(smooth ? 6 : 2);
        expect(shown.calls - bare.calls).toBe(2);
        expect(shown.calls).toBeLessThanOrEqual(100);
      }
      console.info('daylight', JSON.stringify({ most, brightest }));
      expect(most, 'pixels of daylight').toBeGreaterThan(300);
      expect(brightest).toBeGreaterThan(130);
    } finally {
      view.close();
    }
  },
  120000,
);

test('the light is calm: hardly a change in a second, none with reduced motion', async () => {
  // With edge smoothing, a handful of edge pixels flip by a few steps more; without it, only the light counts.
  for (const [reduced, smooth] of [
    [false, false],
    [false, true],
    [true, true],
  ] as const) {
    const view = await open('wet_room_finale', 'mid', reduced, smooth);
    try {
      const at = RIM[4] as { x: number; z: number };
      const hall = view.hall as THREE.Object3D;
      // The rest of the level has its own lamps and dust; here only the hall counts.
      for (const c of (hall.parent as THREE.Object3D).children) c.visible = c === hall;
      const first = await view.picture(at, 10);
      const later = await view.picture(at, 11);
      let max = 0;
      let over = 0;
      for (let i = 0; i < first.data.length; i += 4) {
        const d = Math.max(
          ...[0, 1, 2].map((k) => Math.abs((first.data[i + k] ?? 0) - (later.data[i + k] ?? 0))),
        );
        max = Math.max(max, d);
        if (d > 8) over++;
      }
      console.info('calm', JSON.stringify({ reduced, smooth, max, over }));
      if (reduced) expect(max).toBe(0);
      else if (smooth) expect(over).toBeLessThanOrEqual(20);
      else expect(max).toBeLessThanOrEqual(8);
    } finally {
      view.close();
    }
  }
}, 120000);

test('the hall needs no detail tier, is freed with the level, and stands in no other place', async () => {
  const view = await open('wet_room_finale', 'low');
  const hall = view.hall as THREE.Object3D;
  let triangles = 0;
  const freed: string[] = [];
  hall.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    triangles += (o.geometry.index ?? o.geometry.getAttribute('position')).count / 3;
    expect(o.castShadow || o.receiveShadow).toBe(false);
    o.geometry.addEventListener('dispose', () => freed.push(o.name));
  });
  expect(triangles).toBeLessThan(20000);
  expect((await view.picture(FINALE_CHAIR)).calls).toBeLessThanOrEqual(100);
  view.close();
  expect(freed.sort()).toEqual(['finale_slabs', 'finale_view']);
  expect(hall.parent).toBeNull();

  const other = await open('synaptic_cortex', 'low');
  expect(other.hall).toBeUndefined();
  other.close();
  expect(HALL.slab).toBeGreaterThan(CHAMBER_RADIUS);
}, 120000);
