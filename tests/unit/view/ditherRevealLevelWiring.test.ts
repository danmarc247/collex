import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { loadSurface, type PropTemplate, type SurfaceMaps } from '../../../src/engine/assets/loader';
import { QUALITY } from '../../../src/engine/quality';
import type { FrameInfo, ViewContext } from '../../../src/game/view/types';
import { type Level, Surface, Tile } from '../../../src/sim/level/schema';
import type { Sim } from '../../../src/sim/world/sim';
import { Run } from '../../../src/sim/world/traits';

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
import {
  createLandmarkAnchor,
  type LandmarkAnchorPart,
} from '../../../src/game/view/level/stations/landmarkAnchor';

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
      { kind: 'barrel_red', x: 2, z: 5, rot: 1, solid: true, breakable: true },
      { kind: 'ac_unit', x: 7, z: 3, rot: 0, solid: true, breakable: false },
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

function findStreamedPropMaterials(group: THREE.Group): THREE.MeshStandardNodeMaterial[] {
  const mats: THREE.MeshStandardNodeMaterial[] = [];
  group.traverse((obj) => {
    if (!(obj instanceof THREE.InstancedMesh)) return;
    const mat = obj.material;
    if (mat instanceof THREE.MeshStandardNodeMaterial && mat.name.startsWith('prop-glb-')) {
      mats.push(mat);
    }
  });
  return mats;
}

function findRevealUniform(root: unknown): THREE.UniformNode<'float'> | null {
  const visited = new Set<unknown>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const curr = stack.pop();
    if (!curr || typeof curr !== 'object' || visited.has(curr)) continue;
    visited.add(curr);
    const maybe = curr as { isUniformNode?: boolean; value?: unknown };
    if (maybe.isUniformNode === true && typeof maybe.value === 'number') {
      return curr as THREE.UniformNode<'float'>;
    }
    for (const value of Object.values(curr)) {
      if (value && typeof value === 'object') {
        if (Array.isArray(value)) {
          for (let i = 0; i < value.length; i++) stack.push(value[i]);
        } else {
          stack.push(value);
        }
      }
    }
  }
  return null;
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

describe('LevelView dither reveal wiring', () => {
  test('a failed floor releases its landmark even when the model finishes after teardown', async () => {
    const sim = makeFakeSim(makeCompactLevel());
    let finish!: (part: LandmarkAnchorPart) => void;
    const pending = new Promise<LandmarkAnchorPart>((resolve) => {
      finish = resolve;
    });
    vi.mocked(createLandmarkAnchor).mockReturnValueOnce(pending);
    vi.mocked(loadSurface).mockRejectedValueOnce(new Error('floor unavailable'));
    const view = createLevelView(makeContext(), sim);
    const dispose = vi.fn();
    try {
      await expect(view.ready).rejects.toThrow('floor unavailable');
      expect(view.group.visible).toBe(false);
    } finally {
      view.dispose();
      finish({ mesh: null, dispose });
      await pending;
      sim.world.destroy();
    }
    // The far body of the landmark is made in between.
    await vi.waitFor(() => expect(dispose).toHaveBeenCalledOnce());
  });

  test('level/index.ts stays strictly on three/webgpu without WebGL/GLSL leaks', () => {
    const source =
      readFileSync(resolve(process.cwd(), 'src/game/view/level/index.ts'), 'utf8') +
      '\n' +
      readFileSync(resolve(process.cwd(), 'src/game/view/level/levelResources.ts'), 'utf8');
    expect(source).toContain("from 'three/webgpu'");
    expect(source).not.toMatch(/from\s+['"]three['"]/);
    expect(source).not.toMatch(
      /\bWebGLRenderer\b|\bShaderMaterial\b|\bRawShaderMaterial\b|\bonBeforeCompile\b|\bEffectComposer\b/,
    );
  });

  test('keeps pre-loaded streamed prop materials immediately solid with Early-Z enabled on build()', async () => {
    const level = makeCompactLevel();
    const sim = makeFakeSim(level);
    const ctx = makeContext({ testMode: false, reducedMotion: false });
    const view = createLevelView(ctx, sim);
    await view.ready;

    const mats = findStreamedPropMaterials(view.group);
    expect(mats.map((mat) => mat.name).sort()).toEqual([
      'prop-glb-ac_unit',
      'prop-glb-barrel',
      'prop-glb-barrel_red',
      'prop-glb-crate',
      'prop-glb-terminal',
    ]);

    const uniforms = mats.map((mat) => {
      expect(mat.transparent).toBe(false);
      // Pre-loaded props start solid (solidWhenComplete) so Early-Z stays active and no dither pop-in occurs.
      expect(mat.alphaTest).toBe(0);
      expect(mat.opacityNode).not.toBeNull();
      const uniform = findRevealUniform(mat.opacityNode);
      expect(uniform).not.toBeNull();
      expect(uniform?.value).toBe(1);
      return uniform as THREE.UniformNode<'float'>;
    });

    // Remains solid and clamped at 1 across subsequent updates.
    view.update(sim, [], makeFrame(1, 0));
    view.update(sim, [], makeFrame(2, 0.055));
    for (const u of uniforms) expect(u.value).toBe(1);

    view.dispose();
  });

  test('snaps streamed prop reveal immediately to 1.0 when testMode (?test=1) is enabled', async () => {
    const level = makeCompactLevel();
    const sim = makeFakeSim(level);
    const ctx = makeContext({ testMode: true, reducedMotion: false });
    const view = createLevelView(ctx, sim);
    await view.ready;

    const mats = findStreamedPropMaterials(view.group);
    expect(mats.map((mat) => mat.name).sort()).toEqual([
      'prop-glb-ac_unit',
      'prop-glb-barrel',
      'prop-glb-barrel_red',
      'prop-glb-crate',
      'prop-glb-terminal',
    ]);

    for (const mat of mats) {
      const uniform = findRevealUniform(mat.opacityNode);
      expect(uniform?.value).toBe(1);
    }

    view.update(sim, [], makeFrame(1, 1 / 60));
    for (const mat of mats) {
      const uniform = findRevealUniform(mat.opacityNode);
      expect(uniform?.value).toBe(1);
    }

    view.dispose();
  });

  test('keeps streamed prop reveal solid at 1.0 when reducedMotion is enabled initially or toggled', async () => {
    const level = makeCompactLevel();
    const sim = makeFakeSim(level);

    // Case 1: reducedMotion true from creation.
    const ctxInitial = makeContext({ testMode: false, reducedMotion: true });
    const viewInitial = createLevelView(ctxInitial, sim);
    await viewInitial.ready;
    for (const mat of findStreamedPropMaterials(viewInitial.group)) {
      expect(findRevealUniform(mat.opacityNode)?.value).toBe(1);
    }
    viewInitial.dispose();

    // Case 2: reducedMotion toggled on after creation.
    const ctxDynamic = makeContext({ testMode: false, reducedMotion: false });
    const viewDynamic = createLevelView(ctxDynamic, sim);
    await viewDynamic.ready;

    viewDynamic.update(sim, [], makeFrame(1, 0.055));
    for (const mat of findStreamedPropMaterials(viewDynamic.group)) {
      expect(findRevealUniform(mat.opacityNode)?.value).toBe(1);
    }

    ctxDynamic.reducedMotion = true;
    viewDynamic.update(sim, [], makeFrame(2, 0));
    for (const mat of findStreamedPropMaterials(viewDynamic.group)) {
      expect(findRevealUniform(mat.opacityNode)?.value).toBe(1);
    }

    viewDynamic.dispose();
  });

  test('disposes streamed prop materials cleanly and ignores further updates after dispose()', async () => {
    const level = makeCompactLevel();
    const sim = makeFakeSim(level);
    const ctx = makeContext({ testMode: false, reducedMotion: false });
    const view = createLevelView(ctx, sim);
    await view.ready;

    const mats = findStreamedPropMaterials(view.group);
    expect(mats.map((mat) => mat.name).sort()).toEqual([
      'prop-glb-ac_unit',
      'prop-glb-barrel',
      'prop-glb-barrel_red',
      'prop-glb-crate',
      'prop-glb-terminal',
    ]);
    const disposeSpies = mats.map((mat) => vi.spyOn(mat, 'dispose'));

    view.dispose();
    for (const spy of disposeSpies) {
      expect(spy).toHaveBeenCalledTimes(1);
    }

    // Subsequent update after dispose must remain a safe no-op without mutating disposed materials.
    expect(() => view.update(sim, [], makeFrame(1, 0.1))).not.toThrow();
    for (const mat of mats) {
      expect(findRevealUniform(mat.opacityNode)?.value).toBe(1);
    }
  });
});
