import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createFinishes } from '../../../src/game/view/actors/enemyMesh';
import { applyLook, KIT_LOOK, liftColors, lookOf } from '../../../src/game/view/actors/kits/look';

const part = (finish: string) => ({
  key: `kit:x:0:${finish}`,
  bone: 'body',
  local: new THREE.Matrix4(),
  color: new THREE.Color(0x101014),
  motion: null,
});
const light = (c: THREE.Color) => c.r + c.g + c.b;

test('white zones keep the dark metal, the others wear the chosen look', () => {
  for (const id of ['white_void', 'schematic_vellum', 'frost_monolith'] as const)
    expect(lookOf(id)).toBe('metal');
  for (const id of ['sodium_lightbox', 'polarized_prism', 'synaptic_cortex'] as const) {
    expect(lookOf(id)).toBe(KIT_LOOK);
  }
});

test('the metal look is the finish of the plain chassis', () => {
  const plain = createFinishes();
  const kit = createFinishes();
  applyLook(kit, 'clear');
  expect(kit.plate.metalness).toBeLessThan(plain.plate.metalness);
  expect(kit.plate.emissive.r).toBeGreaterThan(kit.dark.emissive.r);
  applyLook(kit, 'metal');
  expect([kit.plate.emissive.r, kit.dark.emissive.r]).toEqual([0, 0]);
  for (const f of ['plate', 'dark'] as const) {
    expect([kit[f].metalness, kit[f].roughness]).toEqual([plain[f].metalness, plain[f].roughness]);
  }
});

test('the clear look lightens plates, most of all the large ones, and leaves glowing parts alone', () => {
  const [plate, dark, optic] = [part('plate'), part('dark'), part('optic')];
  const before = light(optic.color);
  liftColors([plate, dark, optic], 'clear');
  expect(light(optic.color)).toBe(before);
  expect(light(dark.color)).toBeGreaterThan(before);
  expect(light(plate.color)).toBeGreaterThan(light(dark.color));
});
