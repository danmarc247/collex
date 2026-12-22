/**
 * Values of `bossTelegraphs.ts` that no other test names. Pinned before the module was split
 * (change `long-term-architecture-modularity-and-dereferencing`, task 4.1).
 */
import { describe, expect, test } from 'vitest';
import * as telegraphs from '../../../src/game/view/fx/bossTelegraphs';

describe('boss telegraph values', () => {
  test('patterns and the size of the phase ring pool', () => {
    expect(telegraphs.BOSS_TELEGRAPH_PATTERNS).toEqual([
      'cleave_sweep',
      'halo_charge',
      'piercing_lance',
      'ground_fissure',
    ]);
    expect([
      telegraphs.PHASE_SHIFT_RING_POOL_SIZE,
      telegraphs.PHASE_SHIFT_RING_SEGMENTS,
      telegraphs.PHASE_SHIFT_DEFAULT_TICKS,
    ]).toEqual([4, 64, 48]);
  });

  test('Sector II ring styles: a zone and its boss share one style', () => {
    const styles = telegraphs.SECTOR2_PHASE_SHIFT_RING_STYLES;
    const row = (id: string) => {
      const s = styles[id];
      return s && [s.zoneId, s.outerColor, s.fillColor, s.defaultRadiusMeters, s.dashSpeed, s.pulseSpeed];
    };
    const sodium = ['corroded_noir', 0xffb347, 0xe67a1e, 6.8, 3.4, 8.8];
    const ferrofluid = ['subdeck_media', 0x18e0d0, 0x107a8a, 6.8, 3.5, 9];
    const amber = ['cyanotype_vault', 0xff5a1f, 0xc83e0e, 7, 3.6, 9.4];
    expect(Object.keys(styles).map((id) => [id, row(id)])).toEqual([
      ['sodium_lightbox', sodium],
      ['monolith_arbiter', sodium],
      ['ferrofluid_forge', ferrofluid],
      ['copper_oxide_king', ferrofluid],
      ['copper_oxide_prime', ferrofluid],
      ['amber_dew', amber],
      ['amber_hydra', amber],
      ['amber_manifold', amber],
      ['cobalt_leviathan', ['subdeck_media', 0x18e0d0, 0x0e6e7a, 8, 4, 10]],
    ]);
  });

  test('capstone patterns resolve from the hint first, then from the base pattern', () => {
    const resolve = telegraphs.resolveSector2CapstonePattern;
    for (const id of telegraphs.SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS) expect(resolve(id)).toBe(id);
    const act2 = [
      'slag_cleave',
      'ferrofluid_spike_ring',
      'sodium_beam_sweep',
      'magnetic_vortex_pull',
      'crucible_eruption',
      'cobalt_orbital_barrage',
    ];
    expect(act2.map((hint) => resolve(hint))).toEqual([...telegraphs.SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS]);
    expect(telegraphs.BOSS_TELEGRAPH_PATTERNS.map((p) => resolve(undefined, p))).toEqual([
      'cobalt_arc_sweep',
      'ferrofluid_eruption',
      'sodium_crucible_beam',
      'slag_fissure',
    ]);
    expect(resolve('unknown')).toBe('cobalt_arc_sweep');
  });
});
