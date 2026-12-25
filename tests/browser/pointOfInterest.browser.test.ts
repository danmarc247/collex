/** Map marker, offer card and signs of the points of interest (openspec: zone-points-of-interest). */
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LOOK } from '../../src/engine/look';
import { createCameraRig } from '../../src/game/camera';
import { createHud, createHudStore } from '../../src/game/hud';
import { pointMarkers } from '../../src/game/hud/minimap/pointMarker';
import type { HudIntents } from '../../src/game/hud/state';
import { createHudSync } from '../../src/game/hudSync';
import { createPointOfInterestView } from '../../src/game/view/level/pointOfInterestView';
import { createSim, destroySim } from '../../src/sim/create';
import { type ObservedPoint, observeWorld } from '../../src/sim/observations';
import { step } from '../../src/sim/step';
import { deploySector1Zone } from '../../src/sim/systems/flow';
import type { SimInternal } from '../../src/sim/systems/internal';
import { createPrologueState } from '../../src/sim/systems/prologueOnboarding';
import { noActions } from '../../src/sim/world/actions';
import { Enemy, Position, PrevPosition } from '../../src/sim/world/traits';

const STORE = [0xff, 0xb3, 0x47] as const;
const OFFER = [0xff, 0x6b, 0xd6] as const;

let host: HTMLElement;
const cleanups: (() => void)[] = [];
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  for (const clean of cleanups.splice(0).reverse()) clean();
  host.remove();
  vi.restoreAllMocks();
});

function enter(kind: 'store' | 'offer') {
  for (let seed = 1; seed < 40; seed++) {
    const sim = createSim({ seed }) as SimInternal;
    sim.prologue = createPrologueState({ skipPrologue: true });
    deploySector1Zone(sim, 'subdeck_media', { floorIndex: 1, ignoreZoneLocks: true });
    if (sim.level.point?.kind === kind) {
      cleanups.push(() => destroySim(sim));
      for (const e of [...sim.world.query(Enemy)])
        if (e.get(Enemy)?.pack !== sim.level.point?.pack) e.destroy();
      return { sim, point: sim.level.point };
    }
    destroySim(sim);
  }
  throw new Error(`no ${kind}`);
}

function mount(sim: SimInternal) {
  let nowMs = 0;
  const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  cleanups.push(() => nowSpy.mockRestore());
  const store = createHudStore();
  const hud = createHud(host, store, new Proxy({}, { get: () => () => {} }) as HudIntents);
  cleanups.push(() => hud.dispose());
  const sync = createHudSync(new THREE.Vector3());
  const rig = createCameraRig(1);
  return (at: { x: number; z: number }) => {
    const pos = { x: at.x, z: at.z };
    sim.player?.set(Position, pos);
    sim.player?.set(PrevPosition, pos);
    step(sim, noActions());
    nowMs += 60; // advance past the 50 ms minimap redraw throttle
    const patch = sync.build(sim, sim.events, rig, pos, { w: 1280, h: 720 }, 1 / 60);
    store.setState({ flow: 'playing', ...patch });
  };
}

/** Pixels of about this colour on the corner map. */
function count([r, g, b]: readonly [number, number, number]): number {
  const map = host.querySelector<HTMLCanvasElement>('[data-testid="hud-minimap"]');
  const data = map?.getContext('2d')?.getImageData(0, 0, map.width, map.height).data ?? [];
  let n = 0;
  for (let i = 0; i < data.length; i += 4)
    if (
      Math.abs((data[i] ?? 0) - r) < 14 &&
      Math.abs((data[i + 1] ?? 0) - g) < 14 &&
      Math.abs((data[i + 2] ?? 0) - b) < 14
    )
      n++;
  return n;
}

test.each([
  ['store', STORE],
  ['offer', OFFER],
] as const)('Walk past: the marker of a %s appears at 15 m and stays', (kind, color) => {
  const { sim, point } = enter(kind);
  const show = mount(sim);
  show({ x: point.x + 400, z: point.z });
  expect(observeWorld(sim).point?.seen).toBe(false);
  const before = count(color);
  show({ x: point.x + 15, z: point.z });
  const near = count(color);
  expect(near).toBeGreaterThan(before + 4);
  show({ x: point.x + 400, z: point.z });
  show({ x: point.x + 13, z: point.z });
  expect(count(color)).toBeGreaterThan(before + 4);
});

test('a used store turns into a grey cross on the map', () => {
  const { sim, point } = enter('store');
  const show = mount(sim);
  show({ x: point.x + 15, z: point.z });
  const open = count(STORE);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  show({ x: point.x + 15, z: point.z });
  show({ x: point.x + 15, z: point.z });
  expect(observeWorld(sim).point?.used).toBe(true);
  expect(count(STORE)).toBeLessThan(open);
  // The thin cross has few pixels of its full colour, so the marker itself is checked.
  expect(pointMarkers(observeWorld(sim).point)).toMatchObject([{ shape: 'cross', color: '#8a929b' }]);
});

test('the offer shows its item and its price before anything happens', () => {
  const { sim, point } = enter('offer');
  const show = mount(sim);
  show({ x: point.x + 15, z: point.z });
  const card = () => host.querySelector<HTMLElement>('[data-testid="point-card"]');
  expect(card()?.hidden).toBe(true);
  show({ x: point.x + 1.2, z: point.z });
  const seen = observeWorld(sim).point as ObservedPoint;
  expect(card()?.hidden).toBe(false);
  expect(card()?.textContent).toContain(seen.item?.name);
  expect(card()?.querySelectorAll('.tt-lines li').length).toBeGreaterThan(0);
  expect(card()?.textContent).toContain(`adds 10 Friction and wakes an elite pack of ${seen.ambush}`);
  expect(host.querySelector('[data-testid="hud-prompt"]')?.textContent).toMatch(/Take the item and trigger/);
  const box = card()?.getBoundingClientRect();
  expect(box?.right).toBeLessThanOrEqual(innerWidth);
  expect(box?.bottom).toBeLessThanOrEqual(innerHeight);
});

test('signs: guards carry arrows, the lock opens, and reduced motion stands still', () => {
  const { sim, point } = enter('store');
  const view = createPointOfInterestView(new THREE.Group(), sim.level);
  if (!view) throw new Error('no view');
  cleanups.push(() => view.dispose());
  const frame = (time: number) => ({ tick: 1, alpha: 1, time, dt: 1 / 60, focus: point, azimuth: 0 });
  const arrows = () =>
    view.group.children.filter((c) => c.name.startsWith('guard_mark') && c.visible) as THREE.Mesh[];
  const height = () => arrows()[0]?.position.y;
  view.update(sim, frame(0), true);
  expect(arrows()).toHaveLength(observeWorld(sim).point?.guards.length ?? -1);
  const still = height();
  view.update(sim, frame(0.5), true);
  expect(height()).toBe(still);
  view.update(sim, frame(0.5), false);
  expect(height()).not.toBe(still);
  const shackle = view.group.getObjectByName('lock_shackle');
  const closed = shackle?.position.y ?? 0;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  step(sim, noActions());
  view.update(sim, frame(1), true);
  expect(arrows()).toHaveLength(0);
  expect(shackle?.position.y).toBeGreaterThan(closed);
});

test('signs: the offer loses its item and its warning once it is taken', () => {
  const { sim, point } = enter('offer');
  const view = createPointOfInterestView(new THREE.Group(), sim.level);
  if (!view) throw new Error('no view');
  cleanups.push(() => view.dispose());
  const frame = { tick: 1, alpha: 1, time: 0, dt: 1 / 60, focus: point, azimuth: 0 };
  const sign = view.group.children[0];
  view.update(sim, frame, false);
  expect(sign?.visible).toBe(true);
  sim.player?.set(Position, { x: point.x + 1.2, z: point.z });
  step(sim, noActions());
  step(sim, { ...noActions(), interact: true });
  view.update(sim, frame, false);
  expect(observeWorld(sim).point?.used).toBe(true);
  expect(sign?.visible).toBe(false);
});

test('signs: every guard arrow stands out in the picture, also in front of a lamp', async () => {
  const [W, H] = [1280, 720];
  const { sim, point } = enter('store');
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  host.append(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  cleanups.push(() => renderer.dispose());
  await renderer.init();
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 2));
  const view = createPointOfInterestView(scene, sim.level);
  if (!view) throw new Error('no view');
  cleanups.push(() => view.dispose());
  const guards = observeWorld(sim).point?.guards ?? [];
  const middle = {
    x: guards.reduce((sum, g) => sum + g.x, 0) / guards.length,
    z: guards.reduce((sum, g) => sum + g.z, 0) / guards.length,
  };
  const rig = createCameraRig(W / H);
  cleanups.push(() => rig.dispose());
  rig.snap(middle.x, middle.z);
  rig.update(middle, null, 1 / 60, 0);
  rig.camera.updateMatrixWorld(true);
  /** Orange and black pixels within 24 px of each arrow. */
  const measure = async (ground: number) => {
    scene.background = new THREE.Color(ground);
    view.update(sim, { tick: 1, alpha: 1, time: 0, dt: 1 / 60, focus: point, azimuth: rig.azimuth }, true);
    await new Promise(requestAnimationFrame);
    renderer.render(scene, rig.camera);
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(canvas, 0, 0);
    const { data } = g.getImageData(0, 0, W, H);
    return view.group.children
      .filter((c) => c.name.startsWith('guard_mark_'))
      .map((arrow) => {
        const at = arrow.position.clone().project(rig.camera);
        const [cx, cy] = [Math.round(((at.x + 1) / 2) * W), Math.round(((1 - at.y) / 2) * H)];
        const seen = { fill: 0, edge: 0 };
        for (let y = cy - 24; y <= cy + 24; y++)
          for (let x = cx - 24; x <= cx + 24; x++) {
            const [r = 0, gr = 0, b = 0] = data.subarray((y * W + x) * 4, (y * W + x) * 4 + 3);
            if (r > 150 && r - b > 90 && r - gr > 40) seen.fill++;
            if (r + gr + b < 40) seen.edge++;
          }
        return seen;
      });
  };
  for (const ground of [0xffe2a8, 0x8a7a66]) {
    const marks = await measure(ground);
    expect(marks).toHaveLength(guards.length);
    for (const mark of marks) {
      expect(mark.fill).toBeGreaterThan(80);
      expect(mark.edge).toBeGreaterThan(40);
    }
  }
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  step(sim, noActions());
  for (const mark of await measure(0xffe2a8)) expect(mark).toEqual({ fill: 0, edge: 0 });
});
