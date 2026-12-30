/** Prompt, map marker and floor ring of the side room of a replay (openspec: scaled-route-board). */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createCameraRig } from '../../src/game/camera';
import { createHud, createHudStore } from '../../src/game/hud';
import { pointMarkers } from '../../src/game/hud/minimap/pointMarker';
import type { HudIntents } from '../../src/game/hud/state';
import { createHudSync } from '../../src/game/hudSync';
import { createPointOfInterestView } from '../../src/game/view/level/pointOfInterestView';
import { createSim, destroySim } from '../../src/sim/create';
import { observeWorld } from '../../src/sim/observations';
import { step } from '../../src/sim/step';
import { deployRegisteredZone } from '../../src/sim/systems/campaignGate';
import type { SimInternal } from '../../src/sim/systems/internal';
import { SIDE_ROOM } from '../../src/sim/systems/sideRoom';
import { noActions } from '../../src/sim/world/actions';
import { Enemy, Position, PrevPosition } from '../../src/sim/world/traits';
import { saveAt } from '../unit/fixtures/campaignRoute';

let host: HTMLElement;
const cleanups: (() => void)[] = [];
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  for (const clean of cleanups.splice(0).reverse()) clean();
  host.remove();
});

/** The last floor of a replay with a side room of this kind. One far enemy stays, or the boss would come. */
function enter(kind: 'defence' | 'salvage') {
  for (let seed = 1; seed < 30; seed++) {
    const save = saveAt(4, { cleared: 3, level: 27 });
    save.seed = seed;
    const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
    deployRegisteredZone(sim, 'bloom_gallery', { floorIndex: 3, ignoreZoneLocks: true });
    step(sim, noActions());
    const { point } = sim.level;
    if (point?.kind === kind) {
      cleanups.push(() => destroySim(sim));
      const away = (e: Entity) =>
        Math.hypot((e.get(Position)?.x ?? 0) - point.x, (e.get(Position)?.z ?? 0) - point.z);
      const all = [...sim.world.query(Enemy, Position)].sort((a, b) => away(b) - away(a));
      for (const e of all.slice(1)) e.destroy();
      for (const trait of [Position, PrevPosition]) sim.player?.set(trait, { x: point.x + 1.2, z: point.z });
      return { sim, point };
    }
    destroySim(sim);
  }
  throw new Error(`no ${kind}`);
}

test.each(['defence', 'salvage'] as const)('%s: prompt, ring and marker follow the work', (kind) => {
  const { sim, point } = enter(kind);
  const store = createHudStore();
  const hud = createHud(host, store, new Proxy({}, { get: () => () => {} }) as HudIntents);
  cleanups.push(() => hud.dispose());
  const sync = createHudSync(new THREE.Vector3());
  const rig = createCameraRig(1);
  cleanups.push(() => rig.dispose());
  const view = createPointOfInterestView(new THREE.Group(), sim.level);
  if (!view) throw new Error('no view');
  cleanups.push(() => view.dispose());
  const show = () => {
    const at = { x: point.x + 1.2, z: point.z };
    const patch = sync.build(sim, sim.events, rig, at, { w: 1280, h: 720 }, 1 / 60);
    store.setState({ flow: 'playing', ...patch });
    view.update(sim, { tick: 1, alpha: 1, time: 0, dt: 1 / 60, focus: point, azimuth: 0 }, true);
  };
  const prompt = () => host.querySelector('[data-testid="hud-prompt"]')?.textContent ?? '';
  const work = () => view.group.getObjectByName('side_room_work');

  step(sim, noActions());
  show();
  expect(prompt()).toMatch(kind === 'defence' ? /Start the pump/ : /Cut the locker open/);
  expect(view.group.getObjectByName('side_room_edge')?.visible).toBe(true);
  expect(work()?.visible).toBe(false);

  step(sim, { ...noActions(), interact: true });
  for (let i = 0; i < SIDE_ROOM[kind].holdSteps / 2; i++) step(sim, noActions());
  show();
  expect(prompt()).toMatch(/: (45|50) %/);
  const half = work()?.scale.x ?? 0;
  expect(work()?.visible).toBe(true);
  expect(half).toBeGreaterThan(SIDE_ROOM[kind].radius * 0.4);
  expect(half).toBeLessThan(SIDE_ROOM[kind].radius);

  for (let i = 0; i < SIDE_ROOM[kind].holdSteps / 2 + 5; i++) step(sim, noActions());
  show();
  expect(observeWorld(sim).point?.used).toBe(true);
  expect(view.group.visible).toBe(false);
  expect(prompt()).not.toMatch(/ring|locker/);
  expect(pointMarkers(observeWorld(sim).point)).toMatchObject([{ shape: 'cross' }]);
});
