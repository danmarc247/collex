/** Enemies without a body of their own (Outposts, debug) must not be black holes on a dark floor. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import type { CharacterRig } from '../../../src/game/view/actors/character';
import { addChassisBatches, attachSciFiChassis } from '../../../src/game/view/actors/enemyMesh';
import type { FigureBatches } from '../../../src/game/view/actors/figureBatches';
import { KIT_LOOK } from '../../../src/game/view/actors/kits/look';

const rig = () => {
  const bones = ['head', 'chest', 'hips', 'spine'].map((name) => {
    const bone = new THREE.Bone();
    bone.name = name;
    return bone;
  });
  return { bones, mesh: { skeleton: { boneInverses: [] } } } as unknown as CharacterRig;
};
type Finishes = Record<'plate' | 'dark' | 'optic', THREE.MeshStandardNodeMaterial>;
const finishesOf = () => {
  let finishes: Finishes | undefined;
  const batches = {
    addFigure: (figure: { finishes: Finishes }) => {
      finishes = figure.finishes;
    },
  } as unknown as FigureBatches;
  const chassis = addChassisBatches(batches, 1, true);
  if (!finishes) throw new Error('no finishes');
  return { chassis, finishes };
};
const luminance = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

test('the plain chassis wears the look of the Zone like every other body', () => {
  const { chassis, finishes } = finishesOf();
  chassis.wear('metal');
  const metal = finishes.plate.metalness;
  chassis.wear(KIT_LOOK);
  // Polished metal mirrors a dark room and turns black.
  expect(finishes.plate.metalness).toBeLessThan(0.3);
  expect(finishes.dark.metalness).toBeLessThan(0.3);
  expect(metal).toBeGreaterThan(0.7);
  expect(finishes.plate.emissive.r).toBeGreaterThan(0);
  chassis.dispose();
});

test('its plates are lighter in dark Zones than in white ones, its lamps the same', () => {
  const lit = attachSciFiChassis(rig(), 'standin', KIT_LOOK).parts;
  const metal = attachSciFiChassis(rig(), 'standin', 'metal').parts;
  const helm = (parts: typeof lit) => parts.find((p) => p.key === 'helm')?.color as THREE.Color;
  const visor = (parts: typeof lit) => parts.find((p) => p.key === 'visor')?.color as THREE.Color;
  expect(luminance(helm(lit))).toBeGreaterThan(luminance(helm(metal)) * 3);
  expect(visor(lit).getHex()).toBe(visor(metal).getHex());
});
