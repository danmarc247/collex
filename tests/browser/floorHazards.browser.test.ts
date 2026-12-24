import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createFloorHazardView } from '../../src/game/view/level/floorHazardView';
import type { FrameInfo } from '../../src/game/view/types';
import { createSim, destroySim } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { getWorldFloorHazardsState } from '../../src/sim/systems/floorHazardState';
import { noActions } from '../../src/sim/world/actions';

const frame: FrameInfo = { tick: 0, alpha: 1, time: 0, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 };

test('every steam jet and tripwire that can hurt the player is drawn, with a warning before a burst', () => {
  const sim = createSim({ seed: 7, scene: 'foundry' });
  const scene = new THREE.Scene();
  const view = createFloorHazardView(scene);
  const count = (name: string) => (view.group.getObjectByName(name) as THREE.InstancedMesh).count;
  const at = (name: string, i: number) => {
    const m = new THREE.Matrix4();
    (view.group.getObjectByName(name) as THREE.InstancedMesh).getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m);
  };

  step(sim, noActions());
  const state = getWorldFloorHazardsState(sim);
  if (!state) throw new Error('no hazards');
  view.update(sim, frame, false, () => false);
  const colours = () =>
    ['vent_lamp', 'wire_cap'].map(
      (name) => (view.group.getObjectByName(name) as THREE.InstancedMesh).instanceColor,
    );
  const initial = colours();
  for (const color of initial) expect(color).not.toBeNull();
  expect(count('vent_block')).toBe(0);
  expect(count('wire_post')).toBe(0);
  const lane = state.pressureVents[0];
  if (!lane) throw new Error('no lanes');
  // A vent whose emitter is outside the view must still draw if the far end is visible.
  view.update(
    sim,
    frame,
    false,
    (x, z, r) => Math.hypot(x - lane.x - lane.dirX * lane.range, z - lane.z - lane.dirZ * lane.range) <= r,
  );
  expect(count('vent_block')).toBeGreaterThan(0);
  view.update(sim, frame, false);
  for (const [index, color] of colours().entries()) expect(color).toBe(initial[index]);
  expect(count('vent_block')).toBe(state.pressureVents.length);
  expect(count('wire_post')).toBe(state.arcPylons.length * 2);
  state.pressureVents.forEach((v, i) => {
    expect(at('vent_block', i).distanceTo(new THREE.Vector3(v.x, 0, v.z))).toBeLessThan(0.01);
  });

  // The steel grating covers the whole lane that hurts.
  expect(count('vent_grate')).toBeGreaterThanOrEqual(
    state.pressureVents.reduce((n, v) => n + Math.floor(v.range), 0),
  );

  // Over one full cycle: steam exactly while a jet hurts, and a filled lane in the 0.7 s before.
  const warned = new Map<string, number>();
  for (let i = 0; i < 200; i++) {
    const before = state.pressureVents.map((v) => v.active);
    step(sim, noActions());
    view.update(sim, frame, false);
    expect(count('vent_steam')).toBe(state.pressureVents.filter((v) => v.active).length);
    const warning = count('vent_fill') - count('vent_steam');
    state.pressureVents.forEach((v, k) => {
      if (v.active && !before[k] && i > 45) expect(warned.get(v.id) ?? 0, v.id).toBeGreaterThanOrEqual(42);
      if (v.active) warned.set(v.id, 0);
      else if (warning > 0 && (v.elapsedSteps + v.phaseSteps) % v.intervalSteps > v.intervalSteps - 45)
        warned.set(v.id, (warned.get(v.id) ?? 0) + 1);
    });
  }

  // A wire that has fired shows a thin beam that grows back.
  const wire = state.arcPylons[0];
  if (!wire) throw new Error('no wire');
  wire.armed = false;
  wire.cooldownSteps = wire.rearmSteps;
  view.update(sim, frame, false);
  expect(count('wire_beam')).toBe((state.arcPylons.length - 1) * 2);

  view.dispose();
  expect(scene.children).toHaveLength(0);
  destroySim(sim);
});
