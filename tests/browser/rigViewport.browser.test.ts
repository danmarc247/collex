import { afterEach, expect, test, vi } from 'vitest';
import { createRigViewport, type RigViewport } from '../../src/game/hud/character/rigViewport';
import { createAilmentState, summarizeAilments } from '../../src/sim/systems/ailments';
import { makeItem } from './characterItem';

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
  const rig = createRigViewport({ container: document.body, createRenderer: async () => renderer });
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
