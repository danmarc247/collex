import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { loadPropModel } from '../../src/engine/assets/loader';
import { QUALITY } from '../../src/engine/quality';
import { createLevelView } from '../../src/game/view/level';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import { dressProp } from '../../src/game/view/level/props/propSurface';
import { TILESETS, type TilesetId } from '../../src/game/view/level/tilesets';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { hexToWorld } from '../../src/sim/core';
import { type Level, Surface, Tile } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/world/sim';
import { Run } from '../../src/sim/world/traits';

/** Compact Sector I test level containing all key surfaces (CONCRETE, ASPHALT, GRATE, FLOODED), WALL, VOID, and all 8 prop kinds. */
function act1SampleLevel(theme: Level['theme'], seed: number): Level {
  const w = 12;
  const h = 12;
  const tiles: number[] = [];
  const surface: number[] = [];
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const border = col === 0 || row === 0 || col === w - 1 || row === h - 1;
      const innerWall = col === 6 && row >= 3 && row <= 7;
      if (border) {
        tiles.push(Tile.VOID);
        surface.push(0);
      } else if (innerWall) {
        tiles.push(Tile.WALL);
        surface.push(0);
      } else {
        tiles.push(Tile.FLOOR);
        if (col < 4 && row < 5) surface.push(Surface.GRATE);
        else if (col > 7 && row > 7) surface.push(Surface.FLOODED);
        else if (row < 4) surface.push(Surface.ASPHALT);
        else surface.push(Surface.CONCRETE);
      }
    }
  }
  return {
    v: 1,
    theme,
    seed,
    depth: 0,
    w,
    h,
    tiles,
    surface,
    rooms: [],
    links: [],
    props: [
      { kind: 'crate', x: 3, z: 3, rot: 0, solid: true, breakable: true },
      { kind: 'barrel', x: 4, z: 3, rot: 1, solid: true, breakable: true },
      { kind: 'barrel_red', x: 5, z: 3, rot: 2, solid: true, breakable: true },
      { kind: 'dumpster', x: 3, z: 5, rot: 0, solid: true, breakable: false },
      { kind: 'ac_unit', x: 4, z: 5, rot: 1, solid: true, breakable: false },
      { kind: 'terminal', x: 5, z: 5, rot: 2, solid: true, breakable: false },
      { kind: 'floodlight_stand', x: 8, z: 4, rot: 3, solid: true, breakable: false },
      { kind: 'rubble', x: 9, z: 5, rot: 0, solid: false, breakable: true },
    ],
    lights: [
      {
        kind: 'sodium',
        x: 5,
        y: 3.2,
        z: 5,
        color: 0xffb347,
        intensity: 1.8,
        radius: 8,
        flicker: 'steady',
        rot: 0,
      },
    ],
    spawns: [],
    stations: [{ kind: 'exit', x: 9, z: 9, rot: 0 }],
    start: { x: 4, z: 4 },
    exit: { x: 9, z: 9 },
  };
}

function fakeSim(level: Level): Sim {
  const world = createWorld();
  world.add(Run);
  return {
    level,
    world,
    nav: { w: level.w, h: level.h, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
  };
}

const frame = (tick: number): FrameInfo => ({
  tick,
  alpha: 1,
  time: tick / 60,
  dt: 1 / 60,
  focus: { x: 5, z: 5 },
  azimuth: 0.6,
});

const raf = () => new Promise<number>((r) => requestAnimationFrame(r));

let canvas: HTMLCanvasElement;
let renderer: THREE.WebGPURenderer;
let ctx: ViewContext;
const errors: string[] = [];
const onError = (e: ErrorEvent) => errors.push(String(e.message));

beforeAll(async () => {
  window.addEventListener('error', onError);
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120);
  camera.position.set(14, 16, 16);
  camera.lookAt(5, 0.8, 5);
  ctx = {
    renderer,
    scene: new THREE.Scene(),
    camera,
    // QUALITY.mid enables detail=true (full wallMode TSL trim, GLB prop PBR loading, and landmark anchor).
    quality: QUALITY.mid,
    testMode: true,
    reducedMotion: false,
  };
});

afterAll(() => {
  window.removeEventListener('error', onError);
  renderer.dispose();
});

describe('Sector I tilesets in Chromium (detail=true, forceWebGL)', () => {
  const cases: readonly [TilesetId, Level['theme'], number][] = [
    ['corroded_noir', 'tenement', 7],
    ['subdeck_media', 'tenement', 8],
    ['cyanotype_vault', 'stacks', 7],
    ['projection_sanctuary', 'hub', 7],
  ];

  for (const [tilesetId, theme, seed] of cases) {
    test(`${tilesetId} compiles TSL floor/wall shaders, loads PBR props, renders in budget, and disposes cleanly`, async () => {
      const level = act1SampleLevel(theme, seed);
      const sim = fakeSim(level);
      const view = createLevelView(ctx, sim);
      await view.ready;
      expect(view.tileset.id).toBe(tilesetId);
      expect(view.tileset.wallTopTint).toBe(0x000000);
      expect(TILESETS[tilesetId].whiteMode).toBe(false);

      ctx.camera.position.set(14, 16, 16);
      ctx.camera.lookAt(5, 0.8, 5);
      view.update(sim, [], frame(1));
      await raf();
      renderer.render(ctx.scene, ctx.camera);
      const calls = renderer.info.render.drawCalls;
      const tris = renderer.info.render.triangles;
      expect(tris).toBeGreaterThan(0);
      // Mid tier budget is 300 draw calls / 500k tris (GAME.md).
      expect(calls).toBeLessThanOrEqual(160);
      expect(tris).toBeLessThanOrEqual(500_000);

      view.dispose();
      await raf();
      renderer.render(ctx.scene, ctx.camera);
      expect(errors).toEqual([]);
    }, 60_000);
  }

  test('Sector I props retain pigment, roughness, metalness and selective emission', async () => {
    const crate = await loadPropModel('transit_case', 0.64);
    const callbox = await loadPropModel('grit_noir_callbox', 1.28);
    for (const prop of [crate, callbox]) {
      if (!prop) throw new Error('Missing Sector I prop');
      const g = prop.geometry;
      const count = g.getAttribute('position').count;
      for (const name of ['color', 'normal', 'uv', 'aPbr', 'aEmissive']) {
        expect(g.getAttribute(name).count, name).toBe(count);
      }
      const pbr = g.getAttribute('aPbr');
      expect(pbr.itemSize).toBe(2);
      const values = Array.from({ length: count }, (_, i) => pbr.getY(i));
      expect(Math.min(...values)).toBeLessThan(0.2);
      expect(Math.max(...values)).toBeGreaterThan(0.5);
      const dressed = dressProp('crate', prop, ZONE_PALETTES.corroded_noir);
      expect(dressed.geometry).not.toBe(g);
      const mat = dressed.material as THREE.MeshStandardNodeMaterial;
      expect(mat.normalNode).toBeTruthy();
      expect(mat.roughnessNode).toBeTruthy();
      expect(mat.metalnessNode).toBeTruthy();
      mat.dispose();
      dressed.geometry.dispose();
    }
    const light = callbox?.geometry.getAttribute('aEmissive');
    expect(light?.array.some((v) => v > 0)).toBe(true);
    expect(light?.array.some((v) => v === 0)).toBe(true);
  });

  test('Tile.WALL and Tile.VOID ceilings render pure #000000 with zero model bleeding underneath', async () => {
    const level = act1SampleLevel('tenement', 7);
    const sim = fakeSim(level);
    const view = createLevelView(ctx, sim);
    await view.ready;

    // Place bright unlit crimson spheres underneath Tile.WALL (6,5), underneath Tile.VOID (0,0),
    // and as a positive control directly on walkable Tile.FLOOR (4,4).
    const wallPos = hexToWorld(6, 5, { x: 0, z: 0 });
    const voidPos = hexToWorld(0, 0, { x: 0, z: 0 });
    const floorPos = hexToWorld(4, 4, { x: 0, z: 0 });
    const bleedGeo = new THREE.SphereGeometry(0.45, 12, 12);
    const bleedMat = new THREE.MeshBasicMaterial({ color: 0xff2442 });
    const underWall = new THREE.Mesh(bleedGeo, bleedMat);
    underWall.position.set(wallPos.x, 1.2, wallPos.z);
    const underVoid = new THREE.Mesh(bleedGeo, bleedMat);
    underVoid.position.set(voidPos.x, 1.2, voidPos.z);
    const onFloor = new THREE.Mesh(bleedGeo, bleedMat);
    onFloor.position.set(floorPos.x, 1.2, floorPos.z);
    ctx.scene.add(underWall, underVoid, onFloor);

    const gl = canvas.getContext('webgl2');
    expect(gl).not.toBeNull();
    const px = new Uint8Array(4);
    const readCenter = () => {
      renderer.render(ctx.scene, ctx.camera);
      gl?.readPixels(
        Math.floor(canvas.width / 2),
        Math.floor(canvas.height / 2),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        px,
      );
      return [px[0], px[1], px[2]];
    };

    // The player is far away: close to them the walls in front go down to an edge.
    view.update(sim, [], { ...frame(1), focus: { x: -60, z: -60 } });
    await raf();

    // Positive control: looking straight down at walkable Tile.FLOOR sees the crimson sphere (readback works).
    ctx.camera.position.set(floorPos.x, 12, floorPos.z + 0.01);
    ctx.camera.lookAt(floorPos.x, 1.2, floorPos.z);
    const floorRgb = readCenter();
    expect(floorRgb[0]).toBeGreaterThan(150);

    // Negative control 1: looking straight down at Tile.WALL ceiling must be strictly pure matte #000000.
    ctx.camera.position.set(wallPos.x, 12, wallPos.z + 0.01);
    ctx.camera.lookAt(wallPos.x, 3.2, wallPos.z);
    expect(readCenter()).toEqual([0, 0, 0]);

    // Negative control 2: looking straight down at Tile.VOID ceiling must be strictly pure matte #000000.
    ctx.camera.position.set(voidPos.x, 12, voidPos.z + 0.01);
    ctx.camera.lookAt(voidPos.x, 3.2, voidPos.z);
    expect(readCenter()).toEqual([0, 0, 0]);

    ctx.scene.remove(underWall, underVoid, onFloor);
    bleedGeo.dispose();
    bleedMat.dispose();
    view.dispose();
    expect(errors).toEqual([]);
  }, 60_000);
});
