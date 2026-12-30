import * as THREE from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vitest';
import { createRigViewport, type RigViewport } from '../../src/game/hud/character/rigViewport';
import { type HeroFigure, loadHero } from '../../src/game/view/actors/heroFile';
import { createAilmentState, summarizeAilments } from '../../src/sim/systems/ailments';
import { makeItem } from './characterItem';

/** A stand-in for the figure, there at once. */
const loadFigure = async (): Promise<HeroFigure> => {
  const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(count * 4), 4));
  const weight = new Float32Array(count * 4).map((_, i) => (i % 4 ? 0 : 1));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  const color = new THREE.Texture();
  return { geometry, maps: { color, orm: color, normal: color } };
};

let viewport: RigViewport | undefined;
afterEach(() => {
  viewport?.dispose();
  viewport = undefined;
});

/** Another page can keep the graphics queue busy for over a second, so a drawn frame may come late. */
const DRAWN = { timeout: 10_000 };

test('WebGL 2 rig renders a dragged orbit, switches the weapon mesh and pauses on close', async () => {
  const rig = createRigViewport({
    container: document.body,
    forceWebGL: true,
    reducedMotion: true,
  });
  viewport = rig;
  rig.sync({ equipped: { weapon: makeItem(1) } });
  rig.setActive(true);
  await vi.waitFor(() => expect(rig.getTelemetry().renderCount).toBeGreaterThan(0), DRAWN);
  expect(rig.getTelemetry().backend).toBe('webgl2');
  expect(rig.weaponRig.slots.halberd.visible).toBe(true);
  const first = rig.getTelemetry().renderCount;
  await new Promise(requestAnimationFrame);
  expect(rig.getTelemetry().renderCount).toBe(first);
  const yaw = rig.orbit.yaw;
  const drag = (type: string, clientX: number) =>
    rig.el?.dispatchEvent(new PointerEvent(type, { pointerId: 8, clientX, pointerType: 'mouse' }));
  drag('pointerdown', 30);
  drag('pointermove', 120);
  drag('pointerup', 120);
  expect(rig.orbit.yaw).not.toBe(yaw);
  await vi.waitFor(() => expect(rig.getTelemetry().renderCount).toBeGreaterThan(first), DRAWN);
  const before = rig.getTelemetry().renderCount;
  rig.sync({ equipped: { weapon: makeItem(2, { weaponClass: 'rifle' }) } });
  await vi.waitFor(() => expect(rig.getTelemetry().renderCount).toBeGreaterThan(before), DRAWN);
  expect(rig.weaponRig.slots.halberd.visible).toBe(false);
  expect(rig.weaponRig.slots.rifle.visible).toBe(true);
  rig.setActive(false);
  const stopped = rig.getTelemetry();
  await new Promise(requestAnimationFrame);
  expect(rig.getTelemetry()).toEqual(stopped);
  expect(rig.isLoopScheduled()).toBe(false);
});

test.each(['init', 'draw'])(
  'a failed %s releases the preview and signals the silhouette once',
  async (failure) => {
    const fallback = vi.fn();
    const dispose = vi.fn();
    const rig = createRigViewport({
      container: document.body,
      onRendererFailure: fallback,
      loadFigure,
      createRenderer: async () => {
        if (failure === 'init') throw Error('disabled');
        return {
          render() {
            throw Error('lost');
          },
          dispose,
        };
      },
    });
    viewport = rig;
    rig.setActive(true);
    await new Promise(requestAnimationFrame);
    expect(fallback).toHaveBeenCalledOnce();
    expect(rig.isDisposed()).toBe(true);
    expect(rig.isLoopScheduled()).toBe(false);
    expect(rig.el).toBeNull();
    expect(dispose).toHaveBeenCalledTimes(failure === 'init' ? 0 : 1);
  },
);

test('a late renderer is disposed after closing without notifying a dead view', async () => {
  const fallback = vi.fn();
  const dispose = vi.fn();
  const rig = createRigViewport({
    container: document.body,
    onRendererFailure: fallback,
    loadFigure,
    createRenderer: async () => ({ render() {}, dispose }),
  });
  viewport = rig;
  rig.setActive(true);
  rig.dispose();
  await new Promise(requestAnimationFrame);
  expect(dispose).toHaveBeenCalledOnce();
  expect(fallback).not.toHaveBeenCalled();
});

test('resizing while the renderer initializes keeps the latest size', async () => {
  const setSize = vi.fn();
  const rig = createRigViewport({
    container: document.body,
    loadFigure,
    createRenderer: async () => ({ render() {}, setSize }),
  });
  viewport = rig;
  rig.setActive(true);
  rig.resize(410, 240);
  await new Promise(requestAnimationFrame);
  expect(setSize).toHaveBeenLastCalledWith(410, 240, false);
});

test('closing during setup suspends renderer frame work until the next opening', async () => {
  const renderer = { frameAutoUpdate: true, render: vi.fn() };
  const rig = createRigViewport({
    container: document.body,
    loadFigure,
    createRenderer: async () => renderer,
  });
  viewport = rig;
  rig.setActive(true);
  rig.setActive(false);
  await new Promise(requestAnimationFrame);
  expect(renderer.frameAutoUpdate).toBe(false);
  expect(renderer.render).not.toHaveBeenCalled();
  rig.setActive(true);
  expect(renderer.frameAutoUpdate).toBe(true);
  rig.setActive(false);
  expect(renderer.frameAutoUpdate).toBe(false);
});

test('WebGL 2 refusal removes the unusable preview canvas', async () => {
  const fallback = vi.fn();
  const rig = createRigViewport({ container: document.body, forceWebGL: true, onRendererFailure: fallback });
  viewport = rig;
  if (!rig.canvas) throw Error('missing rig canvas');
  const context = vi.spyOn(rig.canvas, 'getContext').mockReturnValue(null);
  rig.setActive(true);
  await vi.waitFor(() => expect(fallback).toHaveBeenCalledOnce());
  expect(context.mock.calls[0]?.[0]).toBe('webgl2');
  expect(rig.el).toBeNull();
  expect(rig.isLoopScheduled()).toBe(false);
});

test('a renderer disposal failure is reported without an unhandled rejection', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const failure = Error('release failed');
  try {
    const rig = createRigViewport({
      container: document.body,
      loadFigure,
      createRenderer: async () => ({
        render() {},
        dispose: async () => {
          throw failure;
        },
      }),
    });
    viewport = rig;
    rig.setActive(true);
    await new Promise(requestAnimationFrame);
    rig.dispose();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining('preview'), failure));
    expect(rig.el).toBeNull();
  } finally {
    warn.mockRestore();
  }
});

test('a still reduced-motion rig redraws only when its visible state changes', async () => {
  const render = vi.fn();
  const rig = createRigViewport({
    container: document.body,
    reducedMotion: true,
    scheduleFrame: () => 1,
    cancelFrame: () => {},
    loadFigure,
    createRenderer: async () => ({ render }),
  });
  viewport = rig;
  const tick = () => rig.tick(1 / 60);
  rig.sync({ equipped: { chest: makeItem(1, { kind: 'chest' }) } });
  rig.setActive(true);
  tick();
  expect(render).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(rig.getTelemetry().backend).toBe('webgl2'));
  tick();
  expect(render).toHaveBeenCalledTimes(1);
  render.mockClear();
  for (let i = 0; i < 60; i++) {
    rig.sync({ equipped: { chest: makeItem(1, { kind: 'chest' }) } });
    tick();
  }
  expect(render).not.toHaveBeenCalled();
  const ailments = summarizeAilments(createAilmentState());
  const hurt = { weaponClass: 'rifle', hpRatio: 0.1, ailments } as const;
  for (const change of [
    () => rig.orbit.dragDelta(20, 10),
    () => rig.sync({ equipped: { chest: makeItem(1, { kind: 'chest', tier: 5 }) } }),
    () => rig.sync({ equipped: { chest: makeItem(1, { kind: 'chest', tier: 5, calibration: 2 }) } }),
    () => rig.sync({ weaponClass: 'rifle' }),
    () => rig.sync(hurt),
    () => {
      ailments.burn.active = true;
      ailments.burn.stacks = 1;
      rig.sync(hurt);
    },
    () => {
      ailments.burn.stacks++;
      rig.sync(hurt);
    },
    () => rig.resize(300, 240),
    () => rig.canvas?.dispatchEvent(new Event('webglcontextrestored')),
    () => {
      rig.setActive(false);
      rig.setActive(true);
    },
  ]) {
    change();
    tick();
    tick();
    expect(render).toHaveBeenCalledTimes(1);
    render.mockClear();
  }
  rig.sync({ reducedMotion: false });
  tick();
  tick();
  expect(render).toHaveBeenCalledTimes(2);
});

// Scenario: First picture is complete
test('nothing is drawn before the figure is there', async () => {
  let arrive: (figure: HeroFigure) => void = () => {};
  const render = vi.fn();
  const rig = createRigViewport({
    container: document.body,
    loadFigure: () => new Promise((resolve) => (arrive = resolve)),
    createRenderer: async () => ({ render }),
  });
  viewport = rig;
  rig.setActive(true);
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  expect(render).not.toHaveBeenCalled();
  const notice = rig.el?.querySelector('.rig-viewport-wait') as HTMLElement;
  expect(notice.textContent).toBe('LOADING FIGURE');
  expect(rig.el?.getAttribute('aria-busy')).toBe('true');
  arrive(await loadFigure());
  await vi.waitFor(() => expect(render).toHaveBeenCalled());
  await vi.waitFor(() => expect(notice.isConnected).toBe(false));
  expect(rig.el?.hasAttribute('aria-busy')).toBe(false);
  expect(rig.rigGroup.getObjectByName('k04_figure')).toBeDefined();
});

// Scenario: Every weapon class
test.each(['halberd', 'baton', 'shotgun', 'rifle', 'proptool'] as const)(
  'the portrait opens with a %s in hand',
  async (weaponClass) => {
    const fallback = vi.fn();
    const errors = vi.spyOn(console, 'error');
    const rig = createRigViewport({
      container: document.body,
      forceWebGL: true,
      reducedMotion: true,
      pixelRatio: 1,
      onRendererFailure: fallback,
      loadFigure: () => loadHero('portrait'),
    });
    viewport = rig;
    rig.sync({ equipped: { weapon: makeItem(1, { weaponClass }) }, qualityTier: 'ultra' });
    rig.setActive(true);
    await vi.waitFor(() => expect(rig.getTelemetry().renderCount).toBeGreaterThan(0), { timeout: 25_000 });
    expect(fallback).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
    const body = rig.rigGroup.getObjectByName('k04_figure') as THREE.Mesh;
    expect((body.geometry.index?.count ?? 0) / 3).toBeGreaterThan(25_000);
    expect(rig.weaponRig.slots[weaponClass].visible).toBe(true);
    expect(rig.el?.hasAttribute('aria-busy')).toBe(false);
  },
  30_000,
);

// Scenario: Portrait missing
test('without any figure the silhouette takes over', async () => {
  const fallback = vi.fn();
  const rig = createRigViewport({
    container: document.body,
    onRendererFailure: fallback,
    loadFigure: async () => {
      throw Error('offline');
    },
    createRenderer: async () => ({ render() {} }),
  });
  viewport = rig;
  rig.setActive(true);
  await vi.waitFor(() => expect(fallback).toHaveBeenCalledOnce());
  expect(rig.isDisposed()).toBe(true);
});

// Scenario: Frame changes its size
test('the real renderer draws as many pixels as the frame has', async () => {
  const rig = createRigViewport({ container: document.body, forceWebGL: true, pixelRatio: 2, loadFigure });
  viewport = rig;
  rig.setActive(true);
  rig.resize(420, 450);
  await vi.waitFor(() => expect(rig.getTelemetry().renderCount).toBeGreaterThan(0), DRAWN);
  expect([rig.canvas?.width, rig.canvas?.height]).toEqual([840, 900]);
  expect(rig.camera.aspect).toBeCloseTo(420 / 450, 5);
});

// Scenario: Prepared figure
test('after preparing, opening shows the figure in the same frame', async () => {
  const steps: string[] = [];
  const rig = createRigViewport({
    container: document.body,
    loadFigure: async () => {
      steps.push('figure');
      const map = () => new THREE.Texture(document.createElement('canvas'));
      return { ...(await loadFigure()), maps: { color: map(), orm: map(), normal: map() } };
    },
    createRenderer: async () => ({
      render: () => steps.push('draw'),
      initTexture: () => steps.push('map'),
      compileAsync: async () => steps.push('shaders'),
    }),
  });
  viewport = rig;
  const idle = vi.fn(async () => {
    steps.push('idle');
  });
  await rig.prepare(idle);
  // Every picture, of the figure and of what it wears, in a step of its own.
  expect(steps.join(' ')).toMatch(/^idle figure idle( idle map){3,} idle shaders idle draw$/);
  expect(rig.isActive()).toBe(false);
  expect(rig.isLoopScheduled()).toBe(false);
  expect(rig.el?.querySelector('.rig-viewport-wait')).toBeNull();
  rig.setActive(true);
  expect(rig.getTelemetry().renderCount).toBe(2);
  // The frame on screen gets its picture together with its size.
  rig.resize(420, 450);
  expect(rig.getTelemetry().renderCount).toBe(3);
});

// Scenario: Opened before everything is ready
test('opening during the preparation goes on without idle time and says that it is loading', async () => {
  const render = vi.fn();
  const rig = createRigViewport({
    container: document.body,
    loadFigure,
    createRenderer: async () => ({ render }),
  });
  viewport = rig;
  const done = rig.prepare(() => new Promise(() => {}));
  await new Promise(requestAnimationFrame);
  expect(rig.rigGroup.getObjectByName('k04_figure')).toBeUndefined();
  rig.setActive(true);
  expect(rig.el?.querySelector('.rig-viewport-wait')?.textContent).toBe('LOADING FIGURE');
  await done;
  await vi.waitFor(() => expect(render).toHaveBeenCalled());
  expect(rig.el?.querySelector('.rig-viewport-wait')).toBeNull();
});
