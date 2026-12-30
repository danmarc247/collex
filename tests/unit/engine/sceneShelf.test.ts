import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { createSceneShelf } from '../../../src/engine/sceneShelf';
import { createSim, destroySim } from '../../../src/sim/create';
import { deployPrologueZone0 } from '../../../src/sim/systems/flow';

const setup = () => {
  const scene = new THREE.Scene();
  const title = new THREE.Group();
  scene.add(title);
  scene.background = new THREE.Color(0);
  const sim = createSim({ seed: 7, scene: 'hub' });
  const shelf = createSceneShelf(scene);
  const level = new THREE.Group();
  const fog = new THREE.FogExp2(0x112233, 0.1);
  const view = { update: vi.fn(), dispose: vi.fn(() => void scene.remove(level)) };
  shelf.mark();
  scene.add(level);
  scene.fog = fog;
  shelf.put(sim.level, [view]);
  return { scene, title, sim, shelf, level, fog, view };
};

test('Title appears without a level on screen while a prepared place is out of the scene behind the title and comes back whole for the start', () => {
  const { scene, title, sim, shelf, level, fog, view } = setup();
  expect(scene.children).toEqual([title]);
  expect(scene.fog).toBeNull();
  expect(shelf.take(sim.level)).toEqual([view]);
  expect(scene.children).toEqual([title, level]);
  expect(scene.fog).toBe(fog);
  expect(view.dispose).not.toHaveBeenCalled();
  expect(shelf.take(sim.level)).toBeNull();
  destroySim(sim);
});

test('a start somewhere else disposes the prepared place', () => {
  const { scene, title, sim, shelf, view } = setup();
  deployPrologueZone0(sim);
  expect(shelf.take(sim.level)).toBeNull();
  expect(view.dispose).toHaveBeenCalledOnce();
  expect(scene.children).toEqual([title]);
  destroySim(sim);
});

test('the first corridor stays the same level until the first step, then a new start builds it anew', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  deployPrologueZone0(sim);
  const { level } = sim;
  deployPrologueZone0(sim);
  expect(sim.level).toBe(level);
  deployPrologueZone0(sim, 5);
  expect(sim.level).not.toBe(level);
  destroySim(sim);
});
