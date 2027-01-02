/** Light walls in the picture (landmark-light-walls): cost, back side, motion, black rims, memory, pictures. */

import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY, type TierName } from '../../src/engine/quality';
import { CAMERA, createCameraRig } from '../../src/game/camera';
import { landmarkList } from '../../src/game/hud/debug/landmarkList';
import { createActorsView } from '../../src/game/view/actors';
import { createLevelView } from '../../src/game/view/level';
import { type LightWall, resolveLightWalls } from '../../src/game/view/level/stations/lightWall';
import { LIGHT_WALLS } from '../../src/game/view/level/stations/lightWallTuning';
import { buildPanels, createLitMaterial } from '../../src/game/view/level/stations/lightWallView';
import type { TilesetId } from '../../src/game/view/level/tilesets';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import { wallHeight } from '../../src/game/view/level/walls/wallGeometry';
import type { ViewContext } from '../../src/game/view/types';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';
import { Enemy, Player, Position, PrevPosition } from '../../src/sim/world/traits';

const WEBGPU = import.meta.env.VITE_GRADE_WEBGPU === '1';
/** Folder for the review pictures; without it only the checks run. */
const SHOTS: string | undefined = import.meta.env.VITE_LIGHT_WALL_SHOTS;
const W = SHOTS ? 1280 : 480;
const H = SHOTS ? 720 : 270;
let renderer: THREE.WebGPURenderer;

beforeAll(async () => {
  if (SHOTS) await page.viewport(W, H);
  renderer = new THREE.WebGPURenderer({ forceWebGL: !WEBGPU });
  await renderer.init();
  // The renderer falls back to WebGL 2 without a word, which would make the WebGPU run worthless.
  const { isWebGPUBackend = false } = renderer.backend as { isWebGPUBackend?: boolean };
  expect(isWebGPUBackend).toBe(WEBGPU);
  renderer.info.autoReset = false;
  renderer.setSize(W, H);
  applyLook(renderer);
  document.body.style.margin = '0';
  document.body.append(renderer.domElement);
});
afterAll(() => renderer.dispose());

const raf = () => new Promise(requestAnimationFrame);

interface Look {
  readonly azimuth?: number;
  readonly zoom?: number;
  readonly pitch?: number;
  readonly time?: number;
  /** Draws the light walls and nothing else of the level. */
  readonly alone?: boolean;
  readonly hideExhibit?: boolean;
}

async function open(
  place: string,
  tier: TierName,
  { reducedMotion = false, hero = false, glow = true, post = true, playback = false } = {},
) {
  const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  expect(debugTravel(sim, place)).toBe(true);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const scene = new THREE.Scene();
  const rig = createCameraRig(W / H, { testMode: true });
  const quality = { ...QUALITY[tier], rainStreaks: 0, ...(glow ? {} : { bloom: false }) };
  const ctx: ViewContext = {
    scene,
    renderer,
    quality,
    camera: rig.camera,
    testMode: !playback,
    reducedMotion,
  };
  // The post stack keeps its own picture buffers, so the memory check goes without.
  const pipeline = post
    ? createPipeline(renderer, scene, rig.camera, quality)
    : { render: () => renderer.render(scene, rig.camera) };
  const level = createLevelView(ctx, sim);
  await level.ready;
  const actors = hero ? createActorsView(ctx, sim) : null;
  await (actors as { ready?: Promise<void> } | null)?.ready;
  const walls = resolveLightWalls(sim.level, level.tileset.id);
  const mesh = (name: string) => level.group.getObjectByName(name) as THREE.Mesh | undefined;

  const picture = async (focus: { x: number; z: number }, look: Look = {}) => {
    const { azimuth = CAMERA.azimuth, zoom = 0, pitch = 0, time = 1, alone = false } = look;
    rig.snap(focus.x, focus.z);
    rig.rotate(azimuth - rig.azimuth, pitch);
    rig.zoom(zoom);
    const frame = { focus, alpha: 1, time, tick: Math.round(time * 60), dt: 1 / 60, azimuth };
    for (let i = 0; i < 20; i++) rig.update(focus, null, frame.dt, 1);
    if (hero) {
      const player = sim.world.queryFirst(Player, Position);
      player?.set(Position, focus);
      player?.set(PrevPosition, focus);
    }
    // Lamps fade to the new place first.
    for (let i = 0; i < 20; i++) level.update(sim, [], { ...frame, dt: 1 });
    level.update(sim, [], frame);
    actors?.update(sim, [], frame);
    // After the update, because it shows some parts again.
    if (look.hideExhibit)
      for (const c of level.group.children) if (c.name.startsWith('suspended-')) c.visible = false;
    if (alone) for (const c of level.group.children) c.visible = c.name.startsWith('light-wall');
    await raf();
    renderer.info.reset();
    pipeline.render();
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(renderer.domElement, 0, 0, W, H);
    return {
      data: g.getImageData(0, 0, W, H).data,
      calls: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
    };
  };
  return {
    sim,
    ctx,
    level,
    camera: rig.camera,
    walls,
    panels: mesh('light-walls') as THREE.Mesh,
    spill: mesh('light-wall-spill'),
    picture,
    close() {
      actors?.dispose();
      level.dispose();
      rig.dispose();
      destroySim(sim);
    },
  };
}
type Opened = Awaited<ReturnType<typeof open>>;

/** A place `d` metres in front of the panel (behind it when negative), and the camera azimuth that faces it. */
const before = (w: LightWall, d: number) => ({ x: w.x + w.nx * d, z: w.z + w.nz * d });
const facing = (w: LightWall) => Math.atan2(w.nx, w.nz);
const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray, by = 2) => {
  let n = 0;
  for (let i = 0; i < a.length; i += 4)
    if ([0, 1, 2].some((k) => Math.abs((a[i + k] ?? 0) - (b[i + k] ?? 0)) > by)) n++;
  return n;
};
async function withAndWithout(
  v: Opened,
  meshes: (THREE.Mesh | undefined)[],
  at: { x: number; z: number },
  look: Look,
) {
  const shown = await v.picture(at, look);
  for (const m of meshes) if (m) m.visible = false;
  const bare = await v.picture(at, look);
  for (const m of meshes) if (m) m.visible = true;
  return { shown, bare };
}
const first = (v: Opened) => v.walls[0] as LightWall;

test('two draw calls and few triangles for all walls; seen in front, invisible from behind', async () => {
  const v = await open('corroded_noir', 'low');
  try {
    expect(v.walls.length).toBeGreaterThan(0);
    const w = first(v);
    const front = await withAndWithout(v, [v.panels, v.spill], before(w, 6), {
      azimuth: facing(w),
      zoom: 9,
      pitch: -1,
    });
    expect(front.shown.calls - front.bare.calls).toBeLessThanOrEqual(2);
    expect(front.shown.calls).toBeGreaterThan(front.bare.calls);
    expect(front.shown.calls).toBeLessThanOrEqual(110);
    expect(front.shown.triangles - front.bare.triangles).toBeLessThanOrEqual(120);
    expect(changed(front.shown.data, front.bare.data, 40)).toBeGreaterThan((W * H) / 50);

    // Camera behind the panel, looking the way it faces.
    const behind = await withAndWithout(v, [v.panels], before(w, 6), { azimuth: facing(w) + Math.PI });
    expect(changed(behind.shown.data, behind.bare.data)).toBe(0);
    // Player behind the panel and the camera in front: the panel lies in the ground.
    const covered = await withAndWithout(v, [v.panels], before(w, -4), { azimuth: facing(w) });
    expect(changed(covered.shown.data, covered.bare.data)).toBe(0);
  } finally {
    v.close();
  }
}, 120000);

test('rims and gap stay black in front of the lit wall', async () => {
  const seen: Record<string, number> = {};
  for (const glow of [false, true]) {
    const v = await open('corroded_noir', 'mid', { glow });
    try {
      const w = first(v);
      const look = { azimuth: facing(w), zoom: 9, pitch: -1 };
      const { shown, bare } = await withAndWithout(v, [v.panels, v.spill], before(w, 6), look);
      const rim = wallHeight(v.sim.level, 0, 0, v.level.tileset);
      const at = new THREE.Vector3();
      let read = 0;
      let lit = 0;
      let dark = 0;
      for (const d of [0.4, 0.8, 1.2, 1.6])
        for (let s = -w.width / 2 + 1; s <= w.width / 2 - 1; s += 0.5) {
          const p = before(w, d);
          at.set(p.x - w.nz * s, rim, p.z + w.nx * s).project(v.camera);
          if (Math.abs(at.x) > 0.97 || Math.abs(at.y) > 0.97) continue;
          const i = (Math.floor((0.5 - at.y / 2) * H) * W + Math.floor((at.x / 2 + 0.5) * W)) * 4;
          lit = Math.max(lit, ...shown.data.slice(i, i + 3));
          dark = Math.max(dark, ...bare.data.slice(i, i + 3));
          read++;
        }
      expect(read).toBeGreaterThan(20);
      Object.assign(seen, { [`lit${glow}`]: lit, [`dark${glow}`]: dark });
    } finally {
      v.close();
    }
  }
  console.info('rim', JSON.stringify(seen));
  expect(seen.litfalse).toBeLessThanOrEqual(2);
  // The glow of the post stack reaches a little over the edge of the light.
  expect(seen.littrue).toBeLessThanOrEqual(12);
}, 120000);

test('the picture falls; with reduced motion and on the minimal tier it stands still', async () => {
  for (const [tier, reducedMotion, moves] of [
    ['low', false, true],
    ['low', true, false],
    ['minimal', false, false],
  ] as const) {
    const v = await open('ferrofluid_forge', tier, { reducedMotion });
    try {
      const w = first(v);
      expect(v.spill !== undefined).toBe(tier !== 'minimal');
      const look = { azimuth: facing(w), zoom: 9, pitch: -1, alone: true };
      // The first picture still moves the camera into place.
      await v.picture(before(w, 6), look);
      const a = await v.picture(before(w, 6), { ...look, time: 10 });
      const b = await v.picture(before(w, 6), { ...look, time: 20 });
      const n = changed(a.data, b.data);
      console.info('moved', JSON.stringify({ tier, reducedMotion, n }));
      if (moves) expect(n).toBeGreaterThan(200);
      else expect(n).toBe(0);
    } finally {
      v.close();
    }
  }
}, 120000);

test('a scan wall and a falling wall share one shader program', async () => {
  const u = createLevelUniforms();
  const mural = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1);
  mural.needsUpdate = true;
  const wall: LightWall = {
    room: 0,
    side: 'north',
    kind: 'scan',
    destination: true,
    x: 0,
    z: 0,
    nx: 0,
    nz: 1,
    width: 12,
    foot: -2,
    top: 9,
    toFloor: 2,
  };
  const geometry = buildPanels([wall]);
  expect((geometry.index?.count ?? 0) / 3).toBeLessThanOrEqual(40);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.z = 20;
  const shader = async (id: TilesetId) => {
    const { material } = createLitMaterial(LIGHT_WALLS[id], mural, u, 3.2);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    const { vertexShader, fragmentShader } = await renderer.debug.getShaderAsync(scene, camera, mesh);
    mesh.removeFromParent();
    material.dispose();
    // Node numbers count up over the whole page.
    return `${vertexShader}${fragmentShader}`.replace(/\d{2,}/g, '#');
  };
  const scan = await shader('corroded_noir');
  expect(scan.length).toBeGreaterThan(500);
  expect(await shader('ferrofluid_forge')).toBe(scan);
  geometry.dispose();
  mural.dispose();
}, 60000);

test('textures and geometries return when the level goes', async () => {
  const visit = async () => {
    const v = await open('corroded_noir', 'low', { post: false });
    const w = first(v);
    await v.picture(before(w, 6), { azimuth: facing(w) });
    const during = { ...renderer.info.memory };
    v.close();
    await raf();
    return { during, after: { ...renderer.info.memory } };
  };
  // The first visit uploads what the loader keeps.
  const base = (await visit()).after;
  const { during, after } = await visit();
  expect(during.textures).toBeGreaterThan(base.textures);
  expect(after.textures).toBeLessThanOrEqual(base.textures);
  expect(after.geometries).toBeLessThanOrEqual(base.geometries);
}, 120000);

test('the Debug view lists every light wall of the level', async () => {
  const v = await open('white_void', 'low');
  try {
    const lines = [...landmarkList().querySelectorAll('li')].map((li) => li.textContent ?? '');
    expect(lines[0]).toMatch(/^LANDMARK \S+\.glb/);
    expect(lines).toHaveLength(1 + Math.max(1, v.walls.length));
    const w = first(v);
    expect(lines[1]).toContain(`room ${w.room}, ${w.side} side, ${w.width.toFixed(1)} m wide, ink`);
  } finally {
    v.close();
  }
  expect(landmarkList().textContent).toContain('no level');
}, 60000);

const PLACES = [
  'corroded_noir',
  'sodium_lightbox',
  'projection_sanctuary',
  'triptych_monolith',
  'white_void',
];
test
  .runIf(SHOTS)
  .each((import.meta.env.VITE_LIGHT_WALL_PLACES?.split(',') as string[] | undefined) ?? PLACES)(
  'review pictures of %s',
  async (place) => {
    const v = await open(place, 'mid', { hero: true });
    try {
      const w = first(v);
      const save = (name: string) =>
        page.screenshot({ element: renderer.domElement, path: `${SHOTS}/${name}.png` });
      const views = {
        // The resting camera sees north and west walls; for the others it has to be turned.
        near: [before(w, 5), w.nx + w.nz > 0 ? {} : { azimuth: facing(w) - 0.6 }],
        far: [before(w, 7), { azimuth: facing(w) + 0.25, zoom: 9, pitch: -1 }],
      } as const;
      for (const [name, [at, look]] of Object.entries(views)) {
        await v.picture(at, look);
        await save(`after-${place}-${name}`);
        for (const m of [v.panels, v.spill]) if (m) m.visible = false;
        await v.picture(at, look);
        await save(`before-${place}-${name}`);
        for (const m of [v.panels, v.spill]) if (m) m.visible = true;
      }
      if (import.meta.env.VITE_LIGHT_WALL_CLIP === place)
        for (let i = 0; i < 72; i++) {
          await v.picture(before(w, 7), {
            azimuth: facing(w) + (i / 72) * Math.PI * 2,
            zoom: 9,
            pitch: -1,
            time: 1 + i / 12,
          });
          await save(`clip/${String(i).padStart(3, '0')}`);
        }
    } finally {
      v.close();
    }
  },
  600000,
);

// Scenarios: Quiet screens, Gallery tread
const portraitRooms = import.meta.env.VITE_PORTRAIT_ROOMS?.split(',') ?? [
  'projection_sanctuary',
  'hub_gallery',
];
test.each(portraitRooms as string[])(
  'Quiet screens in %s',
  async (place) => {
    const v = await open(place, 'mid', { hero: true, playback: true, reducedMotion: true });
    try {
      const wall = first(v);
      expect(wall).toBeDefined();
      const focus = before(wall, 6);
      const look = { azimuth: facing(wall) + 0.18, zoom: 8, pitch: -0.95 };
      const still = v.panels.material;
      const sculpture = v.level.group.children.find((c) => c.name.startsWith('suspended-'));
      if (v.sim.level.theme === 'hub') expect(sculpture).toBeDefined();
      await v.picture(focus, { ...look, hideExhibit: true });
      if (SHOTS) await page.screenshot({ element: renderer.domElement, path: `${SHOTS}/still-${place}.png` });
      if (place === 'hub_gallery' && SHOTS) {
        await v.picture(v.sim.level.start, { zoom: 6 });
        await page.screenshot({ element: renderer.domElement, path: `${SHOTS}/tread-before.png` });
      }
      v.ctx.reducedMotion = false;
      await v.picture(focus, look);
      await vi.waitFor(() => expect(v.panels.material === still).toBe(false), { timeout: 15000 });
      const floor = v.level.group.getObjectByName('light-floor');
      expect(!!floor).toBe(place === 'hub_gallery');
      const film = await v.picture(focus, look);
      if (SHOTS) await page.screenshot({ element: renderer.domElement, path: `${SHOTS}/film-${place}.png` });
      await new Promise((resolve) => setTimeout(resolve, 220));
      const next = await v.picture(focus, look);
      if (floor && SHOTS) {
        await v.picture(v.sim.level.start, { zoom: 6 });
        await page.screenshot({ element: renderer.domElement, path: `${SHOTS}/tread.png` });
      }
      if (floor) expect(floor.visible).toBe(true);
      expect(changed(film.data, next.data)).toBeGreaterThan(16);
      v.ctx.reducedMotion = true;
      await v.picture(focus, look);
      expect(v.panels.material === still).toBe(true);
      if (floor) expect(floor.visible).toBe(false);
    } finally {
      v.close();
    }
  },
  90000,
);

// Scenario: All five hubs face the resting camera
test('Hub 5 light wall renders visible front-facing pixels from the resting camera in the central rotunda', async () => {
  const v = await open('hub_collapse', 'low', { hero: true });
  try {
    expect(v.walls).toHaveLength(1);
    const w = first(v);
    expect(w.side).toBe('north');
    expect(w.nx).toBe(0);
    expect(w.nz).toBe(1);
    const rotunda = await withAndWithout(v, [v.panels, v.spill], v.sim.level.start, {});
    expect(changed(rotunda.shown.data, rotunda.bare.data, 20)).toBeGreaterThan(100);
  } finally {
    v.close();
  }
}, 120000);
