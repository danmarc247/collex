/**
 * Values of the enemy roster modules that no other test names. Pinned before the modules were split
 * (change `long-term-architecture-modularity-and-dereferencing`, task 4.1).
 */
import { describe, expect, test } from 'vitest';
import {
  ACT2_BOSS_PHASE_THRESHOLDS,
  ACT2_RELIC_ALIASES,
  ACT2_TIER4_RELIC_CATALOG,
  resolveAct2BossId,
  resolveAct2Tier4Relic,
} from '../../../src/sim/enemies/act2FoundryRoster';
import * as act3 from '../../../src/sim/enemies/act3GalleryRoster';
import * as act4 from '../../../src/sim/enemies/act4BleachRoster';
import * as act5 from '../../../src/sim/enemies/act5CollapseRoster';
import * as sector2 from '../../../src/sim/enemies/sector2Roster';

describe('Sectors II to V', () => {
  test('boss phase thresholds', () => {
    expect(ACT2_BOSS_PHASE_THRESHOLDS).toEqual({ phase2MaxRatio: 0.66, phase3MaxRatio: 0.33 });
    expect(act3.ACT3_BOSS_PHASE_THRESHOLDS).toEqual({ phase2MaxRatio: 0.66, phase3MaxRatio: 0.33 });
    expect(act4.ACT4_BOSS_PHASE_THRESHOLDS).toEqual({ phase2MaxRatio: 0.5, phase3MaxRatio: 0.25 });
    expect(act5.ACT5_FINALE_PHASE_THRESHOLDS).toEqual({
      phase1BreachRatio: 0.75,
      phase2FoldRatio: 0.4,
      phase3TerminalRatio: 0,
    });
  });

  test.each([
    ['III', act3.normalizeAngleRad],
    ['IV', act4.normalizeAngleRad],
    ['V', act5.normalizeAngleRad],
  ])('Sector %s wraps angles into half a turn to either side', (_act, normalize) => {
    expect(normalize(0)).toBe(0);
    expect(normalize(Math.PI)).toBe(-Math.PI);
    expect(normalize(1.5 * Math.PI)).toBeCloseTo(-0.5 * Math.PI, 12);
    expect(normalize(-1.5 * Math.PI)).toBeCloseTo(0.5 * Math.PI, 12);
    expect(normalize(7)).toBeCloseTo(7 - 2 * Math.PI, 12);
  });

  test('Sector II boss ids resolve from ids, names, aliases and zones', () => {
    const resolved = [
      'sodium_lightbox',
      ' Copper-Oxide Prime ',
      'amber_manifold',
      'cobalt leviathan',
      'vulc-9',
    ];
    expect(resolved.map(resolveAct2BossId)).toEqual([
      'monolith_arbiter',
      'copper_oxide_king',
      'amber_hydra',
      'cobalt_leviathan',
      undefined,
    ]);
  });

  test('Sector II relics resolve from catalog ids and aliases', () => {
    expect(ACT2_RELIC_ALIASES).toEqual({
      sodium_arbiter_visor: 'sodium_arbiter_visor',
      copper_ferro_carapace: 'copper_ferro_carapace',
      ferro_core_capacitor: 'copper_ferro_carapace',
      amber_crucible_lanyard: 'amber_crucible_lanyard',
      amber_manifold_lens: 'amber_crucible_lanyard',
      cobalt_leviathan_polearm: 'cobalt_leviathan_polearm',
    });
    for (const relic of ACT2_TIER4_RELIC_CATALOG) expect(resolveAct2Tier4Relic(relic.id)).toBe(relic);
    expect(resolveAct2Tier4Relic(' FERRO_CORE_CAPACITOR ')?.id).toBe('copper_ferro_carapace');
    expect(resolveAct2Tier4Relic('rebar_halberd')).toBeUndefined();
  });
});

describe('Sector II', () => {
  test('Sector II boss alias table', () => {
    expect(
      sector2.SECTOR2_BOSS_ALIAS_TABLE.map((e) => [
        e.zoneId,
        e.progressBossId,
        e.canonicalBossId,
        e.displayName,
        e.isCapstone,
      ]),
    ).toEqual([
      ['sodium_lightbox', 'monolith_arbiter', 'monolith_arbiter', 'MONOLITH ARBITER', false],
      ['ferrofluid_forge', 'copper_oxide_king', 'copper_oxide_prime', 'COPPER-OXIDE PRIME', false],
      ['amber_dew', 'amber_hydra', 'amber_manifold', 'AMBER MANIFOLD', false],
      ['amber_dew', 'cobalt_leviathan', 'cobalt_leviathan', 'COBALT LEVIATHAN', true],
    ]);
  });

  test('Sector II bosses resolve to their entry and zone; a zone resolves to its zone boss', () => {
    expect(sector2.resolveSector2BossInfo('amber_dew')?.canonicalBossId).toBe('amber_manifold');
    expect(sector2.resolveSector2BossInfo(' Copper-Oxide Prime ')).toBe(sector2.SECTOR2_BOSS_ALIAS_TABLE[1]);
    const zones = ['monolith_arbiter', 'copper_oxide_king', 'amber_hydra', 'cobalt_leviathan', 'vulc-9'];
    expect(zones.map((id) => sector2.resolveSector2BossInfo(id)?.zoneId)).toEqual([
      'sodium_lightbox',
      'ferrofluid_forge',
      'amber_dew',
      'amber_dew',
      undefined,
    ]);
  });
});
