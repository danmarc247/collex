import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { KIT_LOOK, liftColors, lookOf, setPlateSurface } from '../../../src/game/view/actors/kits/look';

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

test('one plate shader preserves the approved metalness, roughness and fill of each finish', () => {
  const geometry = new THREE.BoxGeometry();
  for (const [look, finish, values] of [
    ['metal', 'dark', [0.62, 0.48, 0]],
    ['metal', 'plate', [0.78, 0.28, 0]],
    ['clear', 'plate', [0.15, 0.5, 0.05]],
    ['clear', 'dark', [0.2, 0.6, 0.008]],
  ] as const) {
    setPlateSurface(geometry, finish, look);
    const surface = geometry.getAttribute('kitSurface');
    expect(surface.count).toBe(geometry.getAttribute('position').count);
    for (let i = 0; i < surface.count; i++) {
      expect([surface.getX(i), surface.getY(i), surface.getZ(i)]).toEqual(values.map(Math.fround));
    }
  }
  geometry.dispose();
});

test('the clear look lightens plates, most of all the large ones, and leaves glowing parts alone', () => {
  const [plate, dark, optic] = [part('plate'), part('dark'), part('optic')];
  const before = light(optic.color);
  liftColors([plate, dark, optic], 'clear');
  expect(light(optic.color)).toBe(before);
  expect(light(dark.color)).toBeGreaterThan(before);
  expect(light(plate.color)).toBeGreaterThan(light(dark.color));
});
