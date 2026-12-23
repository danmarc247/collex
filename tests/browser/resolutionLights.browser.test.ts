import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createViewport } from '../../src/game/game/viewport';
import { FlashLights } from '../../src/game/view/fx/lights';
import { LightPool } from '../../src/game/view/level/lights/lightPool';
import { buildLevel } from '../../src/sim/level';

test('adaptive resizing keeps compiled shaders and pooled lights through 60 combat flashes', async () => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:160px;height:90px';
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 50);
  camera.position.z = 4;
  const box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardNodeMaterial());
  scene.add(box);
  const level = buildLevel('tenement', 7, 1);
  const levels = new Float32Array(level.lights.length).fill(1);
  const pool = new LightPool(level, QUALITY.mid.pointLights, scene);
  const flashes = new FlashLights(3);
  scene.add(flashes.group);
  const viewport = createViewport({
    canvas,
    renderer,
    quality: QUALITY.mid,
    testMode: false,
    rig: {
      resize(aspect) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      },
    },
  });
  const pipeline = createPipeline(renderer, scene, camera, QUALITY.mid);
  const points = () => scene.getObjectsByProperty('isPointLight', true).map((p) => p.uuid);
  const initial = points();
  const base = renderer.getPixelRatio();
  try {
    const css = viewport.cssSize;
    expect(css).toEqual({ w: 160, h: 90 });
    canvas.style.cssText = 'width:320px;height:240px';
    window.dispatchEvent(new Event('resize'));
    expect(css).toEqual({ w: 320, h: 240 });
    expect(camera.aspect).toBeCloseTo(4 / 3);
    canvas.style.cssText = 'width:160px;height:90px';
    window.dispatchEvent(new Event('resize'));
    expect(initial).toHaveLength(QUALITY.mid.pointLights + 3);
    await pipeline.warm();
    // A material can rebuild its node graph while reusing an existing GL program.
    const backend = renderer.backend as unknown as {
      createNodeBuilder(object: THREE.Object3D, renderer: unknown): unknown;
    };
    const builds = vi.spyOn(backend, 'createNodeBuilder');
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('Missing WebGL 2 context');
    const link = gl.linkProgram.bind(gl);
    let links = 0;
    gl.linkProgram = (program) => {
      links++;
      link(program);
    };
    const kinds = ['explosion', 'muzzle', 'static'] as const;
    let minScale = 1;
    for (let i = 0; i < 60; i++) {
      const time = i / 60;
      flashes.flash(kinds[i % 3] ?? 'static', 0, 1, time);
      flashes.update(time);
      pool.update(levels, level.start.x, level.start.z, 1 / 60);
      // Compress the governor's dwell time by feeding several samples per draw.
      for (let sample = 0; sample < 60; sample++) viewport.adapt(i < 10 ? 24 : 12);
      expect(css).toEqual({ w: 160, h: 90 });
      minScale = Math.min(minScale, viewport.scale);
      expect(renderer.getPixelRatio()).toBeCloseTo(base * viewport.scale);
      await new Promise(requestAnimationFrame);
      pipeline.render();
      expect(points()).toEqual(initial);
      expect(flashes.group.children.some((o) => o instanceof THREE.PointLight && o.intensity > 0)).toBe(true);
    }
    expect(minScale).toBe(0.6);
    expect(viewport.scale).toBe(1);
    // Exercise the proposal's 0.5 boundary below the production governor's 0.6 floor.
    for (const scale of [0.5, 1, 0.5, 1]) {
      renderer.setPixelRatio(base * scale);
      await new Promise(requestAnimationFrame);
      pipeline.render();
      expect(points()).toEqual(initial);
    }
    expect(builds).not.toHaveBeenCalled();
    expect(links).toBe(0);
  } finally {
    viewport.dispose();
    flashes.dispose();
    pool.dispose();
    box.geometry.dispose();
    box.material.dispose();
    renderer.dispose();
    canvas.remove();
  }
}, 30000);

test('CSS-only resizes update projection once and adaptive steps avoid layout and duplicate buffer resets', async () => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:160px;height:90px';
  document.body.append(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const resize = vi.fn();
  const viewport = createViewport({
    canvas,
    renderer,
    quality: QUALITY.mid,
    testMode: false,
    rig: { resize },
  });
  const flush = async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  };
  try {
    canvas.style.width = '120px';
    await flush();
    expect(viewport.cssSize).toEqual({ w: 120, h: 90 });
    expect(resize).toHaveBeenLastCalledWith(4 / 3);
    expect(resize).toHaveBeenCalledTimes(2);
    const width = vi.spyOn(canvas, 'clientWidth', 'get');
    const height = vi.spyOn(canvas, 'clientHeight', 'get');
    const resets = vi.spyOn(canvas, 'width', 'set');
    let changes = 0;
    for (let i = 0; i < 180; i++) if (viewport.adapt(24)) changes++;
    expect(changes).toBeGreaterThan(0);
    expect(resets).toHaveBeenCalledTimes(changes);
    expect(width).not.toHaveBeenCalled();
    expect(height).not.toHaveBeenCalled();
    expect(resize).toHaveBeenCalledTimes(2);
    viewport.dispose();
    canvas.style.width = '180px';
    await flush();
    expect(viewport.cssSize.w).toBe(120);
  } finally {
    viewport.dispose();
    vi.restoreAllMocks();
    renderer.dispose();
    canvas.remove();
  }
});

test('moving between displays changes pixel density without changing projection', async () => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:160px;height:90px';
  document.body.append(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const resize = vi.fn();
  const resolutions: EventTarget[] = [];
  const registrations = vi.spyOn(EventTarget.prototype, 'addEventListener');
  const match = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => {
    if (!query.startsWith('(resolution:')) return match(query);
    const media = new EventTarget();
    resolutions.push(media);
    return media as MediaQueryList;
  });
  vi.stubGlobal('devicePixelRatio', 1);
  const viewport = createViewport({
    canvas,
    renderer,
    quality: QUALITY.mid,
    testMode: true,
    rig: { resize },
  });
  try {
    const base = renderer.getPixelRatio();
    const resets = vi.spyOn(canvas, 'width', 'set');
    vi.stubGlobal('devicePixelRatio', 1.2);
    resolutions[0]?.dispatchEvent(new Event('change'));
    expect(renderer.getPixelRatio()).toBeCloseTo(base * 1.2);
    expect(resets).toHaveBeenCalledTimes(1);
    vi.stubGlobal('devicePixelRatio', 1);
    resolutions[1]?.dispatchEvent(new Event('change'));
    expect(renderer.getPixelRatio()).toBeCloseTo(base);
    expect(resets).toHaveBeenCalledTimes(2);
    expect(resize).toHaveBeenCalledTimes(1);
    viewport.dispose();
    vi.stubGlobal('devicePixelRatio', 1.2);
    const densitySignals = registrations.mock.calls.flatMap(([event, , opts], i) =>
      event === 'change' && resolutions.includes(registrations.mock.contexts[i] as EventTarget)
        ? [typeof opts === 'object' && opts?.signal?.aborted]
        : [],
    );
    expect(densitySignals).toEqual([true, true, true]);
    resolutions[2]?.dispatchEvent(new Event('change'));
    expect(resets).toHaveBeenCalledTimes(2);
  } finally {
    viewport.dispose();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    renderer.dispose();
    canvas.remove();
  }
});
