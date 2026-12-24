import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createBreakableHazardView } from '../../src/game/view/level/breakableHazardView';
import type { FrameInfo } from '../../src/game/view/types';
import { createSim, destroySim } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { getWorldFloorHazardsState } from '../../src/sim/systems/floorHazardState';
import { strikeHazardsInArc } from '../../src/sim/systems/hazardStrikes';
import { noActions } from '../../src/sim/world/actions';

const frame: FrameInfo = { tick: 0, alpha: 1, time: 0, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 };

test('canisters and coolant pipes stand where the simulation has them, and show that they are broken', () => {
  const sim = createSim({ seed: 7, scene: 'foundry' });
  const scene = new THREE.Scene();
  const view = createBreakableHazardView(scene);
  const mesh = (name: string) => view.group.getObjectByName(name) as THREE.InstancedMesh;
  step(sim, noActions());
  const state = getWorldFloorHazardsState(sim);
  const [canister] = state?.slagCanisters ?? [];
  const [pipe] = state?.coolantConduits ?? [];
  if (!state || !canister || !pipe) throw new Error('no hazards');

  view.update(sim, frame, false, () => false);
  const colors = mesh('slag_glow').instanceColor;
  expect(colors).not.toBeNull();
  const batch = mesh('slag_canister');
  expect(batch.count).toBe(0);
  expect(mesh('coolant_pipe').count).toBe(0);
  view.update(sim, frame, false);
  expect(mesh('slag_glow').instanceColor).toBe(colors);
  expect(batch.frustumCulled).toBe(true);
  expect(batch.boundingSphere).not.toBeNull();
  const version = batch.instanceMatrix.version;
  view.update(sim, frame, false);
  expect(batch.instanceMatrix.version).toBe(version);
  expect(mesh('slag_canister').count).toBe(6);
  expect(mesh('coolant_pipe').count).toBe(4);
  const m = new THREE.Matrix4();
  mesh('slag_canister').getMatrixAt(0, m);
  const p = new THREE.Vector3().setFromMatrixPosition(m);
  expect(p.distanceTo(new THREE.Vector3(canister.x, 0, canister.z))).toBeLessThan(0.01);

  for (const c of [canister, pipe]) strikeHazardsInArc(sim as never, c.x, c.z, 0, Math.PI * 2, 0.1, 1e4);
  // The marker shows the reach of the blast while the fuse burns; its disc grows to the rim.
  for (let i = 0; i < 18; i++) step(sim, noActions());
  view.update(sim, frame, false);
  expect(mesh('slag_warning').count).toBe(state.slagCanisters.filter((c) => c.fuseSteps >= 0).length);
  mesh('slag_warning').getMatrixAt(0, m);
  expect(new THREE.Vector3().setFromMatrixScale(m).x).toBeCloseTo(canister.blastRadius, 5);
  mesh('slag_warning_fill').getMatrixAt(0, m);
  expect(new THREE.Vector3().setFromMatrixScale(m).x).toBeCloseTo(canister.blastRadius / 2, 5);
  // Behind a wall the same marker is drawn a second time, only where something hides it.
  for (const name of ['slag_warning', 'slag_warning_fill']) {
    const hidden = mesh(`${name}_behind`);
    expect(hidden.count).toBe(mesh(name).count);
    expect((hidden.material as THREE.Material).depthFunc).toBe(THREE.GreaterDepth);
    const same = new THREE.Matrix4();
    hidden.getMatrixAt(0, same);
    mesh(name).getMatrixAt(0, m);
    expect(same.equals(m)).toBe(true);
  }
  for (let i = 0; i < 20; i++) step(sim, noActions());
  view.update(sim, frame, false);
  expect(mesh('slag_canister').count).toBe(state.slagCanisters.filter((c) => !c.detonated).length);
  expect(mesh('slag_canister').count).toBeLessThan(6);
  expect(mesh('coolant_pipe').count).toBe(3);
  expect(mesh('coolant_pipe_broken').count).toBe(1);
  expect(mesh('coolant_pool').count).toBe(1);
  // The frost covers the whole pool that slows.
  mesh('coolant_pool').getMatrixAt(0, m);
  expect(new THREE.Vector3().setFromMatrixScale(m).x).toBeCloseTo(state.coolantPools[0]?.radius ?? 0, 5);

  view.dispose();
  expect(scene.children).toHaveLength(0);
  destroySim(sim);
});
