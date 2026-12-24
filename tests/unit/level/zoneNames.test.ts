import { expect, test } from 'vitest';
import { createSim } from '../../../src/sim/create';
import { placeName } from '../../../src/sim/level';
import { deploySector1Zone } from '../../../src/sim/systems/flowZone';
import { Run } from '../../../src/sim/world/traits';

const ZONES = [
  ['tenement', ['corroded_noir', 'subdeck_media', 'cyanotype_vault']],
  ['foundry', ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew']],
  ['foundry', ['bloom_gallery', 'triptych_monolith', 'polarized_prism']],
  ['foundry', ['white_void', 'schematic_vellum', 'frost_monolith']],
  ['foundry', ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex']],
] as const;

test('each of the 15 zones shows a name of its own', () => {
  const names = ZONES.flatMap(([scene, zones]) => zones.map((z) => placeName(scene, 1, z)));
  expect(new Set(names).size).toBe(15);
  expect(names).not.toContain(placeName('tenement', 1));
  expect(names).not.toContain(placeName('foundry', 1));
});

test('a deployed Sector I zone is shown by its name', () => {
  const sim = createSim({ seed: 7, scene: 'hub', depth: 0 });
  expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
  const run = sim.world.get(Run);
  expect(run && placeName(run.scene, run.depth, sim.level.tilesetId)).toBe('CORRODED NOIR');
});
