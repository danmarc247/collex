/** The diorama of Outpost II holds its light under either calm setting (photosensitive-safety). */
import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { PropTemplate, SurfaceMaps } from '../../../src/engine/assets/loader';
import { QUALITY } from '../../../src/engine/quality';
import type { FrameInfo, ViewContext } from '../../../src/game/view/types';
import { type Level, Surface, Tile } from '../../../src/sim/level/schema';
import type { Sim } from '../../../src/sim/world/sim';
import { Run } from '../../../src/sim/world/traits';

const syncDiorama = vi.hoisted(() => vi.fn());
vi.mock('../../../src/game/view/level/hubLandmarks', () => ({
  createFoundryHubLandmarksRig: () => ({ syncDiorama, dispose() {} }),
}));

vi.mock('../../../src/engine/assets/loader', () => {
  const makeSurface = (): SurfaceMaps => {
    const color = new THREE.DataTexture(new Uint8Array([80, 84, 88, 255]), 1, 1);
    const normal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    const orm = new THREE.DataTexture(new Uint8Array([255, 200, 30, 255]), 1, 1);
    color.needsUpdate = true;
    normal.needsUpdate = true;
    orm.needsUpdate = true;
    return { color, normal, orm, tile: 2 };
  };

  const makePropTemplate = (): PropTemplate => ({
    geometry: new THREE.BoxGeometry(0.6, 0.6, 0.6),
    map: null,
    normalMap: null,
    roughnessMap: null,
    metalnessMap: null,
    emissiveMap: null,
    roughness: 0.7,
    metalness: 0.1,
  });

  return {
    loadKitDetails: vi.fn(async () => ({
      rust: makeSurface(),
      plywood: makeSurface(),
      plastic: makeSurface(),
    })),
    activateLevelAssets: vi.fn(),
    loadSurface: vi.fn(async () => makeSurface()),
    loadPropModel: vi.fn(async () => makePropTemplate()),
  };
});

vi.mock('../../../src/game/view/level/stations/landmarkAnchor', () => ({
  createLandmarkAnchor: vi.fn(async () => ({ mesh: null, dispose: vi.fn() })),
}));

import { createLevelView } from '../../../src/game/view/level';

function makeCompactLevel(): Level {
  const w = 10;
  const h = 10;
  const tiles: number[] = [];
  const surface: number[] = [];
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const wall = col === 0 || row === 0 || col === w - 1 || row === h - 1;
      tiles.push(wall ? Tile.WALL : Tile.FLOOR);
      surface.push(wall ? 0 : Surface.CONCRETE);
    }
  }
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
    props: [
      { kind: 'crate', x: 3, z: 3, rot: 0, solid: true, breakable: true },
      { kind: 'barrel', x: 5, z: 4, rot: 1, solid: true, breakable: true },
      { kind: 'terminal', x: 6, z: 6, rot: 2, solid: true, breakable: false },
    ],
    lights: [
      {
        kind: 'sodium',
        x: 5,
        y: 3.2,
        z: 5,
        color: 0xffb347,
        intensity: 1.5,
        radius: 8,
        flicker: 'steady',
        rot: 0,
      },
    ],
    spawns: [],
    stations: [{ kind: 'exit', x: 8, z: 8, rot: 0 }],
    start: { x: 4, z: 4 },
    exit: { x: 8, z: 8 },
  };
}

function makeFakeSim(level: Level): Sim {
  const world = createWorld();
  world.add(Run);
  return {
    level,
    world,
    nav: { w: level.w, h: level.h, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
  };
}

function makeFrame(tick: number, dt: number): FrameInfo {
  return {
    tick,
    alpha: 1,
    time: tick * dt,
    dt,
    focus: { x: 5, z: 5 },
    azimuth: 0.6,
  };
}

function makeContext(overrides: Partial<ViewContext> = {}): ViewContext {
  const renderer = {
    compileAsync: vi.fn(async () => undefined),
  } as unknown as THREE.WebGPURenderer;
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120);
  camera.position.set(14, 16, 16);
  camera.lookAt(5, 0.8, 5);
  return {
    renderer,
    scene: new THREE.Scene(),
    camera,
    quality: QUALITY.mid,
    testMode: false,
    reducedMotion: false,
    ...overrides,
  };
}

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            clearRect: vi.fn(),
            fillRect: vi.fn(),
            drawImage: vi.fn(),
            getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(16 * 16 * 4).fill(128) })),
            beginPath: vi.fn(),
            arc: vi.fn(),
            fill: vi.fn(),
            save: vi.fn(),
            restore: vi.fn(),
            translate: vi.fn(),
            rotate: vi.fn(),
            scale: vi.fn(),
            fillStyle: '',
          }),
        };
      }
      return {};
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('Outpost II diorama', () => {
  // Scenario: Diorama and signs with Reduced motion
  test.each([
    ['Reduced motion', { reducedMotion: true, reduceFlashing: false }, true],
    ['Reduce flashing', { reducedMotion: false, reduceFlashing: true }, true],
    ['neither', { reducedMotion: false, reduceFlashing: false }, false],
  ])('Diorama and signs with Reduced motion: %s', (_name, settings, calm) => {
    const level: Level = { ...makeCompactLevel(), theme: 'hub', tilesetId: 'hub_foundry', depth: 1 };
    const sim = makeFakeSim(level);
    const view = createLevelView(makeContext(settings), sim);
    view.ready.catch(() => {});
    try {
      view.update(sim, [], makeFrame(1, 1 / 60));
      expect(syncDiorama).toHaveBeenLastCalledWith(0, false, settings.reducedMotion ? 0 : 1 / 60, calm);
    } finally {
      view.dispose();
      sim.world.destroy();
    }
  });
});
