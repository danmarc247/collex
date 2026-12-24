import { describe, expect, test } from 'vitest';
import { bossSpecForTileset } from '../../src/game/view/actors/bossModels';
import { SECTORS, TILESET_IDS } from '../../src/game/view/level/tilesets';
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

    const expectedBySector: Record<1 | 2 | 3 | 4 | 5, BossArchetype> = {
      1: 'ochre_sovereign',
      2: 'cobalt_leviathan',
      3: 'chrome_dreadnought',
      4: 'ink_colossus',
      5: 'masked_wraith',
    };

    for (const group of SECTORS) {
      const sector = group.sector as 1 | 2 | 3 | 4 | 5;
      const expected = expectedBySector[sector];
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

describe('the registry as specified', () => {
  const all = Object.values(TILESET_ECOLOGIES);
  const rows = (tier: 'swarm' | 'core' | 'heavy' | 'elite') =>
    all.map((eco) =>
      eco[tier].map(
        (s) =>
          `${s.name.slice(s.name.indexOf(' ') + 1)}|${s.baseKind}|${s.packMin}-${s.packMax}|${s.scale}|${s.hpMult}|${s.speedMult}`,
      ),
    );

  test('Ranges per tier: scale, health and speed multipliers stay in their bands', () => {
    const bands = {
      swarm: [0.38, 0.48, 0.18, 0.25, 1.25, 1.45],
      core: [0.88, 1.1, 0.85, 1.25, 0.92, 1.18],
      heavy: [1.42, 1.58, 2.1, 2.6, 0.74, 0.88],
      elite: [1.78, 1.85, 4.2, 4.6, 1.04, 1.08],
      boss: [2.55, 2.55, 2.5, 29, 0.95, 0.95],
    } as const;
    for (const [tier, [s0, s1, h0, h1, v0, v1]] of Object.entries(bands)) {
      const species = all.flatMap((eco) => eco[tier as keyof typeof bands]);
      for (const [key, lo, hi] of [
        ['scale', s0, s1],
        ['hpMult', h0, h1],
        ['speedMult', v0, v1],
      ] as const) {
        const values = species.map((s) => s[key]);
        expect(Math.min(...values), `${tier} ${key}`).toBeGreaterThanOrEqual(lo);
        expect(Math.max(...values), `${tier} ${key}`).toBeLessThanOrEqual(hi);
      }
    }
  });

  test('Swarm species: a Mite, a Polyp and a Shard in every tileset', () => {
    for (const row of rows('swarm'))
      expect(row).toEqual([
        'Mite|runner|12-24|0.42|0.22|1.38',
        'Polyp|drone|10-20|0.48|0.25|1.25',
        'Shard|runner|14-30|0.38|0.18|1.45',
      ]);
  });

  test('Core species: six species with their base kinds and pack sizes', () => {
    for (const row of rows('core'))
      expect(row.map((r) => r.split('|').slice(0, 3).join('|'))).toEqual([
        'Proxy Frame|standin|3-5',
        'Strider|runner|3-5',
        'Drifter|drone|3-4',
        'Flare-Tech|heretic|3-4',
        'Warden|enforcer|3-4',
        'Echo|standin|3-5',
      ]);
  });

  test('Boss per tileset: one Understudy boss with a name of its own', () => {
    for (const eco of all) expect(eco.boss.baseKind, eco.tilesetId).toBe('understudy');
    expect(new Set(all.map((eco) => eco.boss.name)).size).toBe(all.length);
    expect(TILESET_ECOLOGIES.corroded_noir?.boss.name).toBe('THE RORSCHACH AUDITOR');
    expect(TILESET_ECOLOGIES.wet_room_finale?.boss.name).toBe('THE PALE SOVEREIGN');
  });

  test('Heavy and elite species: four heavy and two elite ones with their base kinds', () => {
    const short = (row: string[]) => row.map((r) => r.split('|').slice(0, 2).join('|'));
    for (const row of rows('heavy'))
      expect(short(row)).toEqual([
        'Juggernaut|enforcer',
        'Abyssal Bell|drone',
        'Emitter|heretic',
        'Construct|enforcer',
      ]);
    for (const row of rows('elite'))
      expect(short(row)).toEqual(['Filigree Enforcer|enforcer', 'Signal Apex|heretic']);
  });

  test('Fixed archetypes: the same look for the same species in every tileset', () => {
    const looks = {
      Polyp: 'medusa_tracked',
      Shard: 'ink_swarm',
      Strider: 'uv_performer',
      Drifter: 'medusa_tracked',
      Echo: 'sheared_humanoid',
      'Abyssal Bell': 'medusa_tracked',
      Construct: 'voronoi_construct',
      'Filigree Enforcer': 'filigree_elite',
      'Signal Apex': 'filigree_elite',
    };
    for (const eco of all) {
      const species = [...eco.swarm, ...eco.core, ...eco.heavy, ...eco.elite];
      for (const [name, look] of Object.entries(looks))
        expect(species.find((s) => s.name.endsWith(` ${name}`))?.archetype, `${eco.tilesetId} ${name}`).toBe(
          look,
        );
      expect(eco.boss.archetype).toBe(bossArchetypeForTileset(eco.tilesetId));
    }
  });
});
