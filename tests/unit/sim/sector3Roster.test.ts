import { describe, expect, it } from 'vitest';
import { ACT3_ENEMY_KINDS, ACT3_ENEMY_ROSTER } from '../../../src/sim/enemies/act3GalleryRoster';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import {
  assignSector3PackAffixes,
  resolveGalleryArchetypeForSpecies,
  resolveSector3NameplateEnergy,
  rollSector3EnemyAffixes,
  SECTOR3_AFFIX_IDS,
  SECTOR3_BOSS_LEVEL_DELTA,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR3_CODE,
  SECTOR3_GALLERY_ARCHETYPES,
  SECTOR3_HUB_ID,
  SECTOR3_ID,
  SECTOR3_NAME,
  SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
  SECTOR3_STEP_SECONDS,
  SECTOR3_ZONE_AFFIX_POOLS,
  SECTOR3_ZONE_BOSS_PROFILES,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LEVEL_TABLE,
} from '../../../src/sim/enemies/sector3Roster';
import {
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  ENEMY_AFFIX_IDS,
} from '../../../src/sim/systems/enemyAffixes';
import { readModuleSource } from '../fixtures/moduleSource';

describe('Sector 3 Gallery Progression Table, Archetypes & Ecology', () => {
  it('matches canonical Sector 3 zone progression, fixed levels and boss levels', () => {
    expect(SECTOR3_ID).toBe(3);
    expect(SECTOR3_CODE).toBe('III');
    expect(SECTOR3_NAME).toBe('SECTOR III — GALLERY & OPTIC');
    expect(SECTOR3_HUB_ID).toBe('hub_gallery');
    expect(SECTOR3_ZONE_IDS).toEqual(['bloom_gallery', 'triptych_monolith', 'polarized_prism']);
    expect(SECTOR3_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
    expect(SECTOR3_BOSS_LEVEL_DELTA).toBe(3);
    expect(SECTOR3_RARE_AFFIX_UNLOCK_LEVEL).toBe(10);

    expect(SECTOR3_ZONE_LEVEL_TABLE.bloom_gallery).toMatchObject({
      zoneNumber: 7,
      fixedZoneLevel: 13,
      canonicalBossLevel: 16,
      bossName: 'ULTRAVIOLET CHOREOGRAPHER',
      rareAffixesActiveAtZoneEntry: true,
      epicDropsActiveAtZoneEntry: true,
      legendaryDropUnlockInZone: false,
    });
    expect(SECTOR3_ZONE_LEVEL_TABLE.triptych_monolith).toMatchObject({
      zoneNumber: 8,
      fixedZoneLevel: 15,
      canonicalBossLevel: 18,
      bossName: 'THE THREE-PANEL WARDEN',
      rareAffixesActiveAtZoneEntry: true,
      epicDropsActiveAtZoneEntry: true,
      legendaryDropUnlockInZone: true,
    });
    expect(SECTOR3_ZONE_LEVEL_TABLE.polarized_prism).toMatchObject({
      zoneNumber: 9,
      fixedZoneLevel: 17,
      canonicalBossLevel: 20,
      bossName: 'RUBY CHEVRON PRIME',
      rareAffixesActiveAtZoneEntry: true,
      epicDropsActiveAtZoneEntry: true,
      legendaryDropUnlockInZone: true,
    });
  });

  it('bridges all 5-tier Sector 3 tileset ecologies with distinct silhouettes, attack roles, and nameplate shields', () => {
    const silhouettes = new Set<string>();
    const attackRoles = new Set<string>();

    for (const kind of ACT3_ENEMY_KINDS) {
      const bridge = SECTOR3_GALLERY_ARCHETYPES[kind];
      expect(bridge.archetypeId).toBe(kind);
      expect(bridge.stats).toBe(ACT3_ENEMY_ROSTER[kind]);
      expect(bridge.silhouette.trim().length).toBeGreaterThan(0);
      silhouettes.add(bridge.silhouette);
      attackRoles.add(bridge.attackRole);

      expect(bridge.nameplateEnergy.hasEnergyShield).toBe(true);
      expect(bridge.nameplateEnergy.shieldRatio).toBeGreaterThan(0);
      expect(bridge.nameplateEnergy.shieldRatio).toBeLessThanOrEqual(0.75);
      expect(bridge.nameplateEnergy.shieldColorHex).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(bridge.nameplateEnergy.energyBarLabel.trim().length).toBeGreaterThan(0);

      // An elite has a stronger shield.
      const coreEnergy = resolveSector3NameplateEnergy(kind, 'core', 300);
      const eliteEnergy = resolveSector3NameplateEnergy(kind, 'elite', 300);
      expect(eliteEnergy.shieldRatio).toBeGreaterThan(coreEnergy.shieldRatio);
      expect(eliteEnergy.maxShield).toBeGreaterThan(coreEnergy.maxShield);
      expect(eliteEnergy.energyBarLabel).toContain('ELITE');
    }

    // All 4 Gallery archetypes have distinct silhouettes and cover melee, ranged_optic, flanker, suppressor.
    expect(silhouettes.size).toBe(ACT3_ENEMY_KINDS.length);
    expect(attackRoles).toEqual(new Set(['melee', 'ranged_optic', 'flanker', 'suppressor']));

    for (const zoneId of SECTOR3_ZONE_IDS) {
      const ecology = TILESET_ECOLOGIES[zoneId];
      if (!ecology) throw new Error(`no ecology for ${zoneId}`);
      expect(ecology.swarm).toHaveLength(3);
      expect(ecology.core).toHaveLength(6);
      expect(ecology.heavy).toHaveLength(4);
      expect(ecology.elite).toHaveLength(2);
      expect(ecology.boss.archetype).toBe('chrome_dreadnought');

      for (const spec of [...ecology.swarm, ...ecology.core, ...ecology.heavy, ...ecology.elite]) {
        const mapped = resolveGalleryArchetypeForSpecies(spec);
        expect(ACT3_ENEMY_KINDS).toContain(mapped);
      }
    }
  });
});

describe('Sector 3 3-Phase Gallery Zone Boss Profiles', () => {
  it('defines 3-phase profiles with 48-tick (0.8 s) invuln, shockwave knockback at 66%/33% HP, and isBoss metadata', () => {
    expect(SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS).toBe(48);
    expect(SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS).toBeCloseTo(0.8, 10);

    for (const zoneId of SECTOR3_ZONE_IDS) {
      const profile = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
      expect(profile.archetype).toBe('chrome_dreadnought');
      expect(profile.baseKind).toBe('understudy');
      expect(profile.isBoss).toBe(true);
      expect(profile.maxAffixes).toBe(0);
      expect(profile.lootProfileId).toBe('act3_zone_boss');
      expect(profile.phaseShiftInvulnTicks).toBe(48);
      expect(profile.phaseShiftInvulnSeconds).toBeCloseTo(0.8, 10);
      expect(profile.shockwaveRadiusMeters).toBeGreaterThan(7);
      expect(profile.shockwaveKnockbackMeters).toBeGreaterThan(4);
      expect(profile.nameplateEnergy.hasEnergyShield).toBe(true);
      expect(profile.nameplateEnergy.shieldRatio).toBeGreaterThanOrEqual(0.4);

      expect(profile.phases[1].invulnTicksOnEntry).toBe(0);
      expect(profile.phases[1].emitsShockwaveKnockback).toBe(false);
      expect(profile.phases[2].invulnTicksOnEntry).toBe(48);
      expect(profile.phases[2].invulnSecondsOnEntry).toBeCloseTo(0.8, 10);
      expect(profile.phases[2].emitsShockwaveKnockback).toBe(true);
      expect(profile.phases[3].invulnTicksOnEntry).toBe(48);
      expect(profile.phases[3].invulnSecondsOnEntry).toBeCloseTo(0.8, 10);
      expect(profile.phases[3].emitsShockwaveKnockback).toBe(true);

      // Escalating phase multipliers and tightening attack cadence.
      expect(profile.phases[2].damageMultiplier).toBeGreaterThan(profile.phases[1].damageMultiplier);
      expect(profile.phases[3].damageMultiplier).toBeGreaterThan(profile.phases[2].damageMultiplier);
      expect(profile.phases[2].speedMultiplier).toBeGreaterThan(profile.phases[1].speedMultiplier);
      expect(profile.phases[3].speedMultiplier).toBeGreaterThan(profile.phases[2].speedMultiplier);
      expect(profile.phases[2].cadenceMultiplier).toBeLessThan(profile.phases[1].cadenceMultiplier);
      expect(profile.phases[3].cadenceMultiplier).toBeLessThan(profile.phases[2].cadenceMultiplier);

      expect(profile.phases[1].patterns.length).toBeGreaterThanOrEqual(2);
      expect(profile.phases[2].patterns.length).toBeGreaterThanOrEqual(3);
      expect(profile.phases[3].patterns.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('Sector 3 12-Affix Pools, Progressive Rules, Anti-Clumping & Boss Exemption', () => {
  it('includes all 12 canonical affixes in every Sector 3 zone pool', () => {
    expect(SECTOR3_AFFIX_IDS).toHaveLength(12);
    expect(new Set(SECTOR3_AFFIX_IDS)).toEqual(new Set(ENEMY_AFFIX_IDS));

    for (const zoneId of SECTOR3_ZONE_IDS) {
      const pool = SECTOR3_ZONE_AFFIX_POOLS[zoneId];
      expect(pool.bossAffixCount).toBe(0);
      expect(pool.rareUnlockLevel).toBe(10);
      expect(pool.entries).toHaveLength(12);
      const ids = pool.entries.map((e) => e.id);
      expect(new Set(ids)).toEqual(new Set(ENEMY_AFFIX_IDS));
      for (const entry of pool.entries) {
        expect(entry.weight).toBeGreaterThan(0);
        expect(entry.gallerySignature.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('enforces 0-affix Boss exemption, Lv 10..19 Rare 1-affix rule, infrequent Common affixes, and no duplicates', () => {
    for (const zoneId of SECTOR3_ZONE_IDS) {
      // Bosses get 0 affixes at every level in Campaign mode.
      for (const lv of [16, 18, 20, 30, 40]) {
        for (let i = 0; i < 30; i++) {
          expect(
            rollSector3EnemyAffixes({
              seed: 100 + i,
              enemyId: `boss-${zoneId}-${lv}-${i}`,
              zoneId,
              unitLevel: lv,
              category: 'boss',
            }),
          ).toEqual([]);
        }
      }

      // Sector 3 Rares (Lv 13..19) roll exactly 1 affix from the 12-affix pool.
      for (const lv of [13, 15, 17, 19]) {
        const seen = new Set<string>();
        for (let i = 0; i < 80; i++) {
          const rolled = rollSector3EnemyAffixes({
            seed: 300 + i,
            enemyId: `rare-${zoneId}-${lv}-${i}`,
            zoneId,
            unitLevel: lv,
            category: 'rare',
          });
          expect(rolled).toHaveLength(1);
          if (rolled[0]) {
            expect(ENEMY_AFFIX_IDS).toContain(rolled[0]);
            seen.add(rolled[0]);
          }
        }
        expect(seen.size).toBeGreaterThanOrEqual(6);
      }

      // Commons at Lv 13..17 roll 0 or 1 affix (rare 1 affix, never >= 2).
      let commonWithAffix = 0;
      const sampleCount = 120;
      for (let i = 0; i < sampleCount; i++) {
        const rolled = rollSector3EnemyAffixes({
          seed: 400 + i,
          enemyId: `common-${zoneId}-${i}`,
          zoneId,
          unitLevel: SECTOR3_ZONE_LEVEL_TABLE[zoneId].fixedZoneLevel,
          category: 'common',
        });
        expect(rolled.length).toBeLessThanOrEqual(1);
        if (rolled.length === 1) {
          commonWithAffix += 1;
          expect(ENEMY_AFFIX_IDS).toContain(rolled[0]);
        }
      }
      expect(commonWithAffix).toBeGreaterThan(0);
      expect(commonWithAffix).toBeLessThan(sampleCount);

      // Endgame dynamic scaling (Lv 30+): Rares roll 2..3 unique affixes with zero duplicates.
      for (let i = 0; i < 40; i++) {
        const rolled = rollSector3EnemyAffixes({
          seed: 500 + i,
          enemyId: `rare-endgame-${zoneId}-${i}`,
          zoneId,
          unitLevel: 30,
          category: 'rare',
        });
        expect(rolled.length).toBeGreaterThanOrEqual(2);
        expect(rolled.length).toBeLessThanOrEqual(3);
        expect(new Set(rolled).size).toBe(rolled.length);
      }
    }
  });

  it('enforces spatial anti-clumping and strips Boss affixes during pack assignment', () => {
    const candidates = [
      { id: 'boss-0', x: 10, z: 10, unitLevel: 18, category: 'boss' as const },
      { id: 'rare-1', x: 10.5, z: 10, unitLevel: 15, category: 'rare' as const },
      { id: 'rare-2', x: 11.5, z: 10, unitLevel: 15, category: 'rare' as const },
      { id: 'rare-3', x: 12.5, z: 10, unitLevel: 15, category: 'rare' as const },
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `common-${i}`,
        x: 10 + (i % 5) * 0.6,
        z: 10 + Math.floor(i / 5) * 0.6,
        unitLevel: 15,
        category: 'common' as const,
      })),
    ];

    const assignments = assignSector3PackAffixes('triptych_monolith', candidates, 909);
    const bossRow = assignments[0];
    expect(bossRow?.category).toBe('boss');
    expect(bossRow?.affixes).toEqual([]);

    const affixed = assignments
      .map((a, idx) => ({ a, c: candidates[idx] }))
      .filter((row) => row.a.affixes.length > 0);
    const affixedCommons = affixed.filter((row) => row.a.category === 'common');

    for (let i = 0; i < affixedCommons.length; i++) {
      for (let j = i + 1; j < affixedCommons.length; j++) {
        const p1 = affixedCommons[i]?.c;
        const p2 = affixedCommons[j]?.c;
        if (!p1 || !p2) continue;
        expect(Math.hypot(p1.x - p2.x, p1.z - p2.z)).toBeGreaterThanOrEqual(
          CAMPAIGN_AFFIX_MIN_SEPARATION_M - 1e-6,
        );
      }
    }

    for (const anchor of affixed) {
      if (!anchor.c) continue;
      const anchorC = anchor.c;
      const clusterCount = affixed.filter((other) => {
        if (!other.c) return false;
        return (
          Math.hypot(anchorC.x - other.c.x, anchorC.z - other.c.z) <= CAMPAIGN_AFFIX_CLUSTER_RADIUS_M + 1e-6
        );
      }).length;
      expect(clusterCount).toBeLessThanOrEqual(CAMPAIGN_AFFIX_MAX_PER_CLUSTER);
    }
  });
});

describe('Sector 3 module boundaries', () => {
  it('maintains pure headless boundaries and zero fantasy/medieval vocabulary', () => {
    const src = readModuleSource('src/sim/enemies/sector3Roster.ts');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(codeOnly).not.toMatch(/from\s+['"]three/);
    expect(codeOnly).not.toMatch(/from\s+['"]\.\.\/\.\.\/(engine|game)\//);
    expect(codeOnly).not.toMatch(/\b(Math\.random|Date\.now|window|document)\b/);
    expect(src).not.toMatch(
      /\b(king|hydra|knight|sword|magic|arcane|spell|dragon|wizard|mana|goblin|curse|sorcerer|demon|mythic|enchant|rune|alchemy)\b/i,
    );
  });
});
