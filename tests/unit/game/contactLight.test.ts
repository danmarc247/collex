import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { contactSpot, shiftContact } from '../../../src/game/contracts/shiftContact';
import { CONTACT_LIGHT, createContactLight } from '../../../src/game/view/level/contactLight';
import type { FrameInfo } from '../../../src/game/view/types';
import { createSim, destroySim } from '../../../src/sim/create';
import { createShiftIntro, shiftGreeting, shiftTravel } from '../../../src/sim/world/shiftIntro';

const frame = (dt: number): FrameInfo => ({
  tick: 0,
  alpha: 1,
  time: 1,
  dt,
  focus: { x: 0, z: 0 },
  azimuth: 0,
});

test('the light looks for the walking person first, then the operator, then the station', () => {
  const stations = [{ kind: 'supervisor' as const, x: 1, z: 1 }];
  const operators = [{ kind: 'supervisor' as const, x: 2, z: 2 }];
  const crew = [{ id: 'kroll' as const, x: 3, z: 3 }];
  expect(contactSpot('supervisor', crew, operators, stations)).toMatchObject({ x: 3 });
  expect(contactSpot('supervisor', [], operators, stations)).toMatchObject({ x: 2 });
  expect(contactSpot('supervisor', undefined, undefined, stations)).toMatchObject({ x: 1 });
  expect(contactSpot(null, crew, operators, stations)).toBeNull();
  expect(shiftContact('complete')).toBeNull();
});

// Scenario: Person stays clear
test('the cone draws only its far wall, moves to the next contact in the dark and goes when nobody waits', () => {
  const sim = createSim({ scene: 'hub', seed: 7 });
  try {
    const parent = new THREE.Group();
    const at = (kind: string) => sim.level.stations.find((s) => s.kind === kind);
    expect(createContactLight({ testMode: true } as never, parent, sim.level, sim)).toBeNull();

    sim.shiftIntro = shiftTravel(createShiftIntro(), true, true);
    const ctx = { hubCrew: [{ id: 'kroll' as const, x: 4, z: 5 }], reducedMotion: false };
    const light = createContactLight(ctx, parent, sim.level, sim);
    if (!light) throw new Error('no light');
    const cone = light.group.getObjectByName('contact-light-cone') as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.Material
    >;
    expect(cone.material.side).toBe(THREE.BackSide);
    expect(cone.material.depthTest).toBe(true);
    light.update(sim, frame(CONTACT_LIGHT.out));
    light.update(sim, frame(CONTACT_LIGHT.in));
    expect(light.group.visible).toBe(true);
    expect(cone.position).toMatchObject({ x: 4, z: 5 });

    sim.shiftIntro = shiftGreeting(sim.shiftIntro, 'supervisor');
    light.update(sim, frame(CONTACT_LIGHT.out / 2));
    expect(cone.position.x).toBe(4);
    light.update(sim, frame(CONTACT_LIGHT.out));
    light.update(sim, frame(CONTACT_LIGHT.in));
    expect(cone.position.x).toBe(at('merchant')?.x);

    sim.shiftIntro = createShiftIntro({ skipIntro: true });
    light.update(sim, frame(CONTACT_LIGHT.out * 2));
    expect(light.group.visible).toBe(false);
    light.dispose();
    expect(parent.children).toHaveLength(0);
  } finally {
    destroySim(sim);
  }
});
