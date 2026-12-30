/** Prompt, clearance gauge and map marker of the points of interest (openspec: zone-points-of-interest). */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createCameraRig } from '../../../src/game/camera';
import { pointMarkers } from '../../../src/game/hud/minimap/pointMarker';
import { createHudSync } from '../../../src/game/hudSync';
import { pointPrompt } from '../../../src/game/hudSync/pointPrompt';
import { createSim, destroySim } from '../../../src/sim/create';
import { type ObservedPoint, observeWorld } from '../../../src/sim/observations';
import { deploySector1Zone } from '../../../src/sim/systems/flow';
import { createPrologueState } from '../../../src/sim/systems/prologueOnboarding';

const store: ObservedPoint = {
  kind: 'store',
  x: 4,
  z: 5,
  seen: true,
  used: false,
  near: true,
  guards: [{ id: 1, x: 0, z: 0 }],
  item: null,
  ambush: 0,
  friction: 10,
  progress: 0,
  started: false,
};
const offer: ObservedPoint = { ...store, kind: 'offer', guards: [], ambush: 4 };

test('the prompt says what the point is waiting for', () => {
  expect(pointPrompt(store)?.text).toBe('Locked. 1 marked guard left.');
  expect(pointPrompt(offer)?.text).toBe('F  Take the item and trigger the trap');
  expect(pointPrompt({ ...offer, near: false })).toBeNull();
  expect(pointPrompt({ ...offer, used: true })).toBeNull();
  expect(pointPrompt(null)).toBeNull();
});

test('the side room of a replay names its work, then how far it is', () => {
  const room = { ...store, guards: [] };
  expect(pointPrompt({ ...store, kind: 'breach' })?.text).toBe('Locked. 1 marked guard left.');
  expect(pointPrompt({ ...room, kind: 'defence' })?.text).toMatch(/^F {2}Start the pump.*Optional\.$/);
  expect(pointPrompt({ ...room, kind: 'salvage' })?.text).toMatch(/^F {2}Cut the locker open.*Optional\.$/);
  const half = { ...room, started: true, progress: 0.5 };
  expect(pointPrompt({ ...half, kind: 'defence' })?.text).toBe('Hold the ring: 50 %');
  expect(pointPrompt({ ...half, kind: 'salvage' })?.text).toBe('Stay beside the locker: 50 %');
  expect(pointPrompt({ ...half, kind: 'defence', used: true })).toBeNull();
});

test('the marker shows by shape as well as colour what the point is and whether it is used', () => {
  expect(pointMarkers({ ...store, seen: false })).toEqual([]);
  const looks = [store, offer, { ...store, used: true }].map((p) => pointMarkers(p)[0]);
  expect(looks.map((m) => m?.shape)).toEqual(['ring', 'star', 'cross']);
  expect(new Set(looks.map((m) => m?.color)).size).toBe(3);
  expect(looks.every((m) => m?.visibility === 'always')).toBe(true);
});

test('a floor with an ambush in waiting starts at 0 % clearance', () => {
  for (let seed = 1; ; seed++) {
    const sim = createSim({ seed });
    sim.prologue = createPrologueState({ skipPrologue: true });
    deploySector1Zone(sim, 'subdeck_media', { floorIndex: 1, ignoreZoneLocks: true });
    const kind = observeWorld(sim).point?.kind;
    const patch = createHudSync(new THREE.Vector3()).build(
      sim,
      sim.events,
      createCameraRig(1),
      sim.level.start,
      { w: 1280, h: 720 },
      1 / 60,
    );
    destroySim(sim);
    if (kind !== 'offer') continue;
    expect(patch.sectorClearance?.clearancePct).toBe(0);
    return;
  }
});
