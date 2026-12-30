import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { SurfaceMaps } from '../../src/engine/assets/loader';
import { QUALITY } from '../../src/engine/quality';
import { createDropMaterial, createEnemyArsenalMaterial } from '../../src/game/view/actors/arsenal/material';
import { type ActorLookup, Fx } from '../../src/game/view/fx';
import { CameraBasis } from '../../src/game/view/fx/shared';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import { createKitMaterial } from '../../src/game/view/level/kit/kitMaterial';
import { createFurniture } from '../../src/game/view/level/props/furniture';
import { createProps } from '../../src/game/view/level/props/propsView';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import type { Level, PropKind } from '../../src/sim/level/schema';
import type { SimEvent } from '../../src/sim/world/events';
import type { Sim } from '../../src/sim/world/sim';

let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let canvas: HTMLCanvasElement;

const look: ActorLookup = {
  position: () => false,
  kind: () => null,
  canStrike: () => false,
  player: { x: 0, z: 0, ok: false },
};

const world = createWorld();
const sim = { world, events: [] } as unknown as Sim;

function makeDummyMaps(): { maps: SurfaceMaps; dispose: () => void } {
  const mkTex = (rgba: string) => {
    const cv = document.createElement('canvas');
    cv.width = 2;
    cv.height = 2;
    const ctx2d = cv.getContext('2d');
    if (ctx2d) {
      ctx2d.fillStyle = rgba;
      ctx2d.fillRect(0, 0, 2, 2);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  };
  const color = mkTex('rgb(180, 180, 180)');
  const normal = mkTex('rgb(128, 128, 255)');
  const orm = mkTex('rgb(200, 200, 200)');
  return {
    maps: { color, normal, orm, tile: 2 },
    dispose() {
      color.dispose();
      normal.dispose();
      orm.dispose();
    },
  };
}

function makePropLevel(propCount: number): Level {
  const w = 32;
  const h = 32;
  const tiles = new Array<number>(w * h).fill(1);
  const surface = new Array<number>(w * h).fill(1);
  const kinds: PropKind[] = ['crate', 'barrel_red', 'telescreen', 'locker', 'table'];
  const props = Array.from({ length: propCount }, (_, i) => ({
    kind: kinds[i % kinds.length] ?? 'crate',
    x: 2 + (i % 24),
    z: 2 + Math.floor(i / 24),
    rot: i % 4,
    solid: true,
    breakable: true,
  }));
  return {
    v: 1,
    theme: 'tenement',
    seed: 7,
    depth: 0,
    w,
    h,
    tiles,
    surface,
    rooms: [],
    links: [],
    props,
    lights: [],
    spawns: [],
    stations: [],
    start: { x: 4, z: 4 },
    exit: { x: 28, z: 28 },
  };
}

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(12, 14, 24);
  camera.lookAt(12, 0, 8);
});

afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

async function renderFrame(): Promise<void> {
  await new Promise(requestAnimationFrame);
  renderer.info.reset();
  renderer.render(scene, camera);
}

describe('propsSmashView', () => {
  test('dispatches metal and electronic propBreak VFX without wood splinters or cyan squares, with a floor scuff decal', async () => {
    const propMaterial = createEnemyArsenalMaterial();
    const tinted: THREE.Material[] = [];
    const fx = new Fx(QUALITY.mid, propMaterial, (t) => {
      const m = createDropMaterial(t);
      tinted.push(m);
      return m;
    });
    scene.add(fx.group);

    const particleSpy = vi.spyOn(fx.particles, 'burst');
    const quarksSpy = vi.spyOn(fx.quarks, 'burst');

    try {
      const events: SimEvent[] = [
        { type: 'propBreak', kind: 'crate#0', x: 2, z: 2 },
        { type: 'propBreak', kind: 'table#1', x: 3, z: 2 },
        { type: 'propBreak', kind: 'chair#2', x: 4, z: 2 },
        { type: 'propBreak', kind: 'office_chair#3', x: 5, z: 2 },
        { type: 'propBreak', kind: 'plywood_flat#4', x: 6, z: 2 },
        { type: 'propBreak', kind: 'locker#5', x: 2, z: 4 },
        { type: 'propBreak', kind: 'cart#6', x: 3, z: 4 },
        { type: 'propBreak', kind: 'cable_spool#7', x: 4, z: 4 },
        { type: 'propBreak', kind: 'barrel_red#8', x: 5, z: 4 },
        { type: 'propBreak', kind: 'telescreen#9', x: 2, z: 6 },
        { type: 'propBreak', kind: 'terminal#10', x: 3, z: 6 },
        { type: 'propBreak', kind: 'floodlight_stand#11', x: 4, z: 6 },
        { type: 'propBreak', kind: 'camera_post#12', x: 5, z: 6 },
      ];

      fx.onEvents(events, 1.0, look);

      const presetCalls = (preset: string) =>
        particleSpy.mock.calls.filter((call) => call[0] === preset).length;

      expect(presetCalls('landDust')).toBe(13);
      expect(presetCalls('debrisMetal')).toBe(9);
      expect(presetCalls('sparks')).toBe(9);
      expect(presetCalls('debrisGlass')).toBe(4);

      // The colour of sparks, not of the cyan signals.
      expect(quarksSpy.mock.calls.map((call) => call.slice(3))).toEqual(Array(4).fill([0xffe2b0, 10]));

      const cam = new CameraBasis();
      cam.update(camera);
      fx.update(sim, 0, 1.05, 1 / 60, cam);

      // Pooled floor scuff decal stamped under every broken prop (13 events).
      expect(fx.decalsAlpha.count).toBe(13);
      await renderFrame();

      // Level clear removes active scuffs.
      fx.clear();
      fx.update(sim, 0, 1.1, 1 / 60, cam);
      expect(fx.decalsAlpha.count).toBe(0);
    } finally {
      particleSpy.mockRestore();
      quarksSpy.mockRestore();
      fx.dispose();
      propMaterial.dispose();
      for (const m of tinted) m.dispose();
    }
  });

  // Scenario: Ready before the first break
  test('breaks fly as one drawn object, build nothing at the break and leak zero GPU resources', async () => {
    // Warm up renderer baseline (standard lit mesh + point light + DataTexture path).
    const warmMaps = makeDummyMaps();
    const warmUni = createLevelUniforms();
    const warmMat = createKitMaterial('warm-kit', { rust: warmMaps.maps, plastic: warmMaps.maps }, warmUni);
    const warmLight = new THREE.PointLight(0xffffff, 1, 5);
    const warmProps = createProps(makePropLevel(5), warmMat);
    for (const m of warmProps.meshes) scene.add(m);
    scene.add(warmLight);
    await renderFrame();
    for (const m of warmProps.meshes) scene.remove(m);
    scene.remove(warmLight);
    warmProps.dispose();
    warmMat.dispose();
    warmMaps.dispose();
    warmLight.dispose();
    await renderFrame();

    const base = { ...renderer.info.memory };

    for (let cycle = 0; cycle < 2; cycle++) {
      const dummy = makeDummyMaps();
      const uniforms = createLevelUniforms();
      const kitMat = createKitMaterial(
        `test-kit-${cycle}`,
        { rust: dummy.maps, plastic: dummy.maps },
        uniforms,
      );
      const level = makePropLevel(270);
      const props = createFurniture(level, kitMat, {}, false, ZONE_PALETTES.corroded_noir);
      for (const m of props.meshes) scene.add(m);
      const pieces = props.pieces as THREE.Mesh;
      scene.add(pieces);
      const ctx = { reducedMotion: false } as ViewContext;
      let time = 0;
      const show = async (events: SimEvent[]) => {
        time += 1 / 30;
        for (const e of events) if (e.type === 'propBreak') expect(props.breakByTag(e.kind)).toBe(true);
        props.fly(events, { time, focus: { x: 12, z: 12 } } as FrameInfo, ctx);
        await renderFrame();
      };
      const breakOf = (i: number): SimEvent => {
        const p = level.props[i] as Level['props'][number];
        return { type: 'propBreak', kind: `${p.kind}#${i}`, x: p.x, z: p.z };
      };
      const drawn = () => pieces.geometry.drawRange.count / 3;
      expect(pieces).toBeDefined();
      expect(props.count).toBe(270);
      expect(props.drawn).toBe(270);

      await show([]);
      const calls = renderer.info.render.drawCalls;
      const ready = { ...renderer.info.memory };
      // One empty block keeps its program ready.
      expect(drawn()).toBe(24);

      await show([breakOf(0)]);
      expect(props.drawn).toBe(269);
      expect(drawn()).toBeGreaterThan(100);
      expect(drawn()).toBeLessThan(1300);
      expect(renderer.info.render.drawCalls).toBeLessThanOrEqual(calls);
      expect(renderer.info.memory.geometries).toBe(ready.geometries);
      expect(renderer.info.memory.textures).toBe(ready.textures);
      expect(renderer.info.memory.programs).toBe(ready.programs);

      // A second hide of the same object changes nothing.
      expect(props.hide(0)).toBe(true);
      expect(props.drawn).toBe(269);
      props.cull(camera, 12, 8, 50);
      expect(props.drawn).toBe(269);

      await show(level.props.slice(1).map((_, i) => breakOf(i + 1)));
      expect(props.drawn).toBe(0);
      expect(drawn()).toBeLessThan(150 * 130);
      expect(props.meshes.filter((m) => m.visible)).toEqual([]);
      expect(pieces.visible).toBe(true);
      expect(renderer.info.render.drawCalls).toBeLessThanOrEqual(calls);
      expect(renderer.info.memory.programs).toBe(ready.programs);

      // Also exercise Fx propBreak + render in the same cycle for combined leak coverage.
      const propMaterial = createEnemyArsenalMaterial();
      const tinted: THREE.Material[] = [];
      const fx = new Fx(QUALITY.low, propMaterial, (t) => {
        const m = createDropMaterial(t);
        tinted.push(m);
        return m;
      });
      scene.add(fx.group);
      const cam = new CameraBasis();
      cam.update(camera);
      fx.onEvents(
        [
          { type: 'propBreak', kind: 'crate#0', x: 2, z: 2 },
          { type: 'propBreak', kind: 'barrel_red#1', x: 3, z: 2 },
          { type: 'propBreak', kind: 'telescreen#2', x: 4, z: 2 },
        ],
        0,
        look,
      );
      for (let f = 0; f < 3; f++) {
        fx.update(sim, 0, 0.05 + f * 0.05, 1 / 60, cam);
        await renderFrame();
      }

      for (const m of props.meshes) scene.remove(m);
      props.dispose();
      kitMat.dispose();
      dummy.dispose();
      fx.dispose();
      propMaterial.dispose();
      for (const m of tinted) m.dispose();
      await renderFrame();

      expect(renderer.info.memory.textures, `textures after cycle ${cycle}`).toBe(base.textures);
      expect(renderer.info.memory.geometries, `geometries after cycle ${cycle}`).toBe(base.geometries);
    }
  });
});
