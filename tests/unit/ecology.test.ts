import { describe, expect, test } from 'vitest';
import { bossSpecForTileset } from '../../src/game/view/actors/bossModels';
import { INSTALLMENTS, TILESET_IDS } from '../../src/game/view/level/tilesets';
import {
  BOSS_ARCHETYPE_SPECS,
  BOSS_ARCHETYPES,
  type BossArchetype,
  bossArchetypeForTileset,
  TILESET_BOSS_ARCHETYPES,
  TILESET_ECOLOGIES,
} from '../../src/sim/enemies/ecology';

const FORBIDDEN_FILM_SET_TERMS = /\b(director|understudy|greenroom|cut|take|movie)\b/i;

describe('Per-Tileset 5-Tier Enemy Ecology', () => {
  test('all 16 regional Zone tilesets define complete 5-tier enemy species & pack budgets', () => {
    const entries = Object.values(TILESET_ECOLOGIES);
    expect(entries.length).toBe(16);
    for (const eco of entries) {
      // 2-3 very small swarm species in packs of 10-30
      expect(eco.swarm.length).toBeGreaterThanOrEqual(2);
      expect(eco.swarm.length).toBeLessThanOrEqual(3);
      for (const s of eco.swarm) {
        expect(s.packMin).toBeGreaterThanOrEqual(10);
        expect(s.packMax).toBeLessThanOrEqual(30);
        expect(s.scale).toBeLessThanOrEqual(0.55);
      }
      // 5-7 small-to-medium core species in packs of 3-5
      expect(eco.core.length).toBeGreaterThanOrEqual(5);
      expect(eco.core.length).toBeLessThanOrEqual(7);
      for (const c of eco.core) {
        expect(c.packMin).toBeGreaterThanOrEqual(3);
        expect(c.packMax).toBeLessThanOrEqual(5);
      }
      // 3-5 large solo species
      expect(eco.heavy.length).toBeGreaterThanOrEqual(3);
      expect(eco.heavy.length).toBeLessThanOrEqual(5);
      for (const h of eco.heavy) {
        expect(h.packMin).toBe(1);
        expect(h.packMax).toBe(1);
        expect(h.scale).toBeGreaterThanOrEqual(1.35);
      }
      // 1-3 very large rare elites
      expect(eco.elite.length).toBeGreaterThanOrEqual(1);
      expect(eco.elite.length).toBeLessThanOrEqual(3);
      for (const e of eco.elite) {
        expect(e.scale).toBeGreaterThanOrEqual(1.7);
      }
      // 1 super-large boss
      expect(eco.boss.scale).toBeGreaterThanOrEqual(2.4);
    }
  });

  test('all 6 hard sci-fi boss archetypes are represented across the 16 Zone ecologies', () => {
    const represented = new Set<string>();
    for (const eco of Object.values(TILESET_ECOLOGIES)) {
      expect(BOSS_ARCHETYPES).toContain(eco.boss.archetype as BossArchetype);
      represented.add(eco.boss.archetype);
    }
    expect(represented).toEqual(new Set(BOSS_ARCHETYPES));
  });

  test('all 21 tilesets map to matching hard sci-fi boss archetypes consistent with bossModels.ts', () => {
    expect(TILESET_IDS).toHaveLength(21);
    expect(Object.keys(TILESET_BOSS_ARCHETYPES).sort()).toEqual([...TILESET_IDS].sort());

    const expectedByInstallment: Record<1 | 2 | 3 | 4 | 5, BossArchetype> = {
      1: 'ochre_sovereign',
      2: 'cobalt_leviathan',
      3: 'chrome_dreadnought',
      4: 'ink_colossus',
      5: 'masked_wraith',
    };

    for (const group of INSTALLMENTS) {
      const inst = group.installment as 1 | 2 | 3 | 4 | 5;
      const expected = expectedByInstallment[inst];
      expect(bossArchetypeForTileset(group.hub)).toBe(expected);
      for (const zone of group.zones) {
        expect(bossArchetypeForTileset(zone)).toBe(expected);
        expect(TILESET_ECOLOGIES[zone]?.boss.archetype).toBe(expected);
      }
      if (group.finale) {
        expect(bossArchetypeForTileset(group.finale)).toBe('pale_sovereign');
        expect(TILESET_ECOLOGIES[group.finale]?.boss.archetype).toBe('pale_sovereign');
      }
    }

    for (const id of TILESET_IDS) {
      const arch = bossArchetypeForTileset(id);
      expect(BOSS_ARCHETYPES).toContain(arch);
      const viewSpec = bossSpecForTileset(id);
      expect(viewSpec.id.endsWith(`_${arch}`)).toBe(true);
      expect(BOSS_ARCHETYPE_SPECS[arch].title).toBe(viewSpec.title);
    }
  });

  test('all boss archetypes, display names, and species ids contain zero film-set/theatrical terms', () => {
    for (const arch of BOSS_ARCHETYPES) {
      expect(arch).not.toMatch(FORBIDDEN_FILM_SET_TERMS);
      expect(BOSS_ARCHETYPE_SPECS[arch].title).not.toMatch(FORBIDDEN_FILM_SET_TERMS);
    }

    for (const id of TILESET_IDS) {
      const arch = bossArchetypeForTileset(id);
      expect(arch).not.toMatch(FORBIDDEN_FILM_SET_TERMS);
    }

    for (const eco of Object.values(TILESET_ECOLOGIES)) {
      expect(eco.boss.id).not.toMatch(FORBIDDEN_FILM_SET_TERMS);
      expect(eco.boss.name).not.toMatch(FORBIDDEN_FILM_SET_TERMS);
      expect(eco.boss.archetype).not.toMatch(FORBIDDEN_FILM_SET_TERMS);
    }
  });
});
