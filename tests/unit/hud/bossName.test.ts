import { expect, test } from 'vitest';
import { bossDisplayName } from '../../../src/game/contracts/bossName';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';

const ZONES = [
  ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
  ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
  ['white_void', 'schematic_vellum', 'frost_monolith'],
  ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex', 'wet_room_finale'],
].flat();

test.each(ZONES)('the boss of %s has its own name, whatever its body is', (zone) => {
  const name = TILESET_ECOLOGIES[zone]?.boss.name;
  expect(name).toBeTruthy();
  for (const body of [undefined, 'understudy', 'ochre_sovereign']) {
    expect(bossDisplayName(body, zone, 'FALLBACK')).toBe(name);
  }
});

test('the zones have different bosses', () => {
  expect(new Set(ZONES.map((z) => bossDisplayName(undefined, z, 'FALLBACK'))).size).toBe(ZONES.length);
});

test('Sector II tells its zone boss and its capstone apart', () => {
  expect(bossDisplayName('amber_hydra', 'amber_dew', 'FALLBACK')).toBe('AMBER MANIFOLD');
  expect(bossDisplayName('cobalt_leviathan', 'amber_dew', 'FALLBACK')).toBe('COBALT LEVIATHAN');
});

test('a level outside the campaign keeps the fallback', () => {
  expect(bossDisplayName('understudy', undefined, 'FALLBACK')).toBe('FALLBACK');
});
