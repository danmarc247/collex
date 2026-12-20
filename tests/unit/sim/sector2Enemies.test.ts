import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACT2_ENEMY_KINDS, ACT2_ENEMY_ROSTER } from '../../../src/sim/enemies/act2FoundryRoster';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import {
  assignSector2PackAffixes,
  buildSector2ZonePack,
  createSector2BossSpawnSpec,
  evaluateSector2BossPhaseShift,
  isSector2ZoneId,
  resolveFoundryArchetypeForSpecies,
  resolveSector2ActiveLevel,
  resolveSector2BossPhase,
  resolveSector2BossSpawnLevel,
  resolveSector2DeathChoreography,
  rollSector2EnemyAffixes,
  rollSector2ZoneLoot,
  SECTOR2_AFFIX_IDS,
  SECTOR2_BOSS_LEVEL_DELTA,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR2_BOSS_PHASE_THRESHOLDS,
  SECTOR2_CODE,
  SECTOR2_DEATH_CHOREOGRAPHY,
  SECTOR2_EPIC_DROP_UNLOCK_LEVEL,
  SECTOR2_FOUNDRY_ARCHETYPES,
  SECTOR2_HUB_ID,
  SECTOR2_ID,
  SECTOR2_LOOT_MAPPINGS,
  SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
  SECTOR2_STEP_SECONDS,
  SECTOR2_ZONE_AFFIX_POOLS,
  SECTOR2_ZONE_BOSS_PROFILES,
  SECTOR2_ZONE_ECOLOGIES,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_LEVEL_TABLE,
} from '../../../src/sim/enemies/sector2Roster';
import {
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  ENEMY_AFFIX_IDS,
} from '../../../src/sim/systems/enemyAffixes';

describe('Sector 2 Foundry Progression Table & Ecology', () => {
  it('matches canonical Sector 2 zone progression, fixed levels, and Boss +3 spawn rules', () => {
    expect(SECTOR2_ID).toBe(2);
    expect(SECTOR2_CODE).toBe('II');
    expect(SECTOR2_HUB_ID).toBe('hub_foundry');
    expect(SECTOR2_ZONE_IDS).toEqual(['sodium_lightbox', 'ferrofluid_forge', 'amber_dew']);
    expect(SECTOR2_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
    expect(SECTOR2_BOSS_LEVEL_DELTA).toBe(3);
    expect(SECTOR2_RARE_AFFIX_UNLOCK_LEVEL).toBe(10);
    expect(SECTOR2_EPIC_DROP_UNLOCK_LEVEL).toBe(12);

    expect(SECTOR2_ZONE_LEVEL_TABLE.sodium_lightbox).toMatchObject({
      zoneNumber: 4,
      fixedZoneLevel: 7,
      canonicalBossLevel: 10,
      bossName: 'MONOLITH ARBITER',
      rareAffixesActiveAtZoneEntry: false,
      epicDropUnlockInZone: false,
    });
    expect(SECTOR2_ZONE_LEVEL_TABLE.ferrofluid_forge).toMatchObject({
      zoneNumber: 5,
      fixedZoneLevel: 9,
      canonicalBossLevel: 12,
      bossName: 'COPPER-OXIDE PRIME',
      rareAffixesActiveAtZoneEntry: true,
      epicDropUnlockInZone: true,
    });
    expect(SECTOR2_ZONE_LEVEL_TABLE.amber_dew).toMatchObject({
      zoneNumber: 6,
      fixedZoneLevel: 11,
      canonicalBossLevel: 14,
      bossName: 'AMBER MANIFOLD',
      rareAffixesActiveAtZoneEntry: true,
      epicDropUnlockInZone: true,
    });

    expect(isSector2ZoneId('sodium_lightbox')).toBe(true);
    expect(isSector2ZoneId('ferrofluid_forge')).toBe(true);
    expect(isSector2ZoneId('amber_dew')).toBe(true);
    expect(isSector2ZoneId('corroded_noir')).toBe(false);

    // Fixed campaign pass ignores playerLevel unless dynamicScaling is enabled.
    expect(resolveSector2ActiveLevel('sodium_lightbox', { playerLevel: 18 })).toBe(7);
    expect(resolveSector2ActiveLevel('sodium_lightbox', { dynamicScaling: true, playerLevel: 27 })).toBe(27);
    expect(resolveSector2BossSpawnLevel(7)).toBe(10);
    expect(resolveSector2BossSpawnLevel(9)).toBe(12);
    expect(resolveSector2BossSpawnLevel(11)).toBe(14);
    expect(resolveSector2BossSpawnLevel(27)).toBe(30);
  });

  it('bridges all 5-tier Sector 2 tileset ecologies with the four Foundry tactical archetypes', () => {
    for (const kind of ACT2_ENEMY_KINDS) {
      const bridge = SECTOR2_FOUNDRY_ARCHETYPES[kind];
      expect(bridge.archetypeId).toBe(kind);
      expect(bridge.stats).toBe(ACT2_ENEMY_ROSTER[kind]);
    }

    for (const zoneId of SECTOR2_ZONE_IDS) {
      const zoneEco = SECTOR2_ZONE_ECOLOGIES[zoneId];
      const baseEco = TILESET_ECOLOGIES[zoneId];
      expect(baseEco).toBeDefined();
      expect(zoneEco.ecology).toBe(baseEco);
      expect(zoneEco.ecology.swarm).toHaveLength(3);
      expect(zoneEco.ecology.core).toHaveLength(6);
      expect(zoneEco.ecology.heavy).toHaveLength(4);
      expect(zoneEco.ecology.elite).toHaveLength(2);
      expect(zoneEco.ecology.boss.archetype).toBe('cobalt_leviathan');

      for (const spec of [
        ...zoneEco.ecology.swarm,
        ...zoneEco.ecology.core,
        ...zoneEco.ecology.heavy,
        ...zoneEco.ecology.elite,
      ]) {
        const mapped = resolveFoundryArchetypeForSpecies(spec);
        expect(ACT2_ENEMY_KINDS).toContain(mapped);
      }
    }
  });

  it('deterministically builds Sector 2 packs with frozen -2..+2 spawn levels and identical seed parity', () => {
    for (const zoneId of SECTOR2_ZONE_IDS) {
      const packA = buildSector2ZonePack({
        seed: 707,
        zoneId,
        floorIndex: 2,
        packIndex: 1,
      });
      const packB = buildSector2ZonePack({
        seed: 707,
        zoneId,
        floorIndex: 2,
        packIndex: 1,
      });
      expect(packA).toEqual(packB);

      const roster = SECTOR2_ZONE_ECOLOGIES[zoneId];
      const expectedLevel = SECTOR2_ZONE_LEVEL_TABLE[zoneId].fixedZoneLevel;
      expect(packA.activeZoneLevel).toBe(expectedLevel);
      expect(packA.members.length).toBeGreaterThanOrEqual(roster.packSizeRange[0]);
      expect(packA.members.length).toBeLessThanOrEqual(roster.packSizeRange[1]);

      for (const member of packA.members) {
        expect(member.frozenAtSpawn).toBe(true);
        expect(member.spawnLevel).toBeGreaterThanOrEqual(Math.max(1, expectedLevel - 2));
        expect(member.spawnLevel).toBeLessThanOrEqual(expectedLevel + 2);
        expect(ACT2_ENEMY_KINDS).toContain(member.foundryArchetype);
      }
    }
  });
});

describe('Sector 2 3-Phase Foundry Zone Boss Profiles', () => {
  it('defines 3-phase profiles with 48-tick (0.8 s) invuln and shockwave knockback at 66%/33% HP', () => {
    expect(SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS).toBe(48);
    expect(SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS).toBeCloseTo(0.8, 10);
    expect(SECTOR2_BOSS_PHASE_THRESHOLDS.phase2MaxRatio).toBe(0.66);
    expect(SECTOR2_BOSS_PHASE_THRESHOLDS.phase3MaxRatio).toBe(0.33);

    for (const zoneId of SECTOR2_ZONE_IDS) {
      const profile = SECTOR2_ZONE_BOSS_PROFILES[zoneId];
      expect(profile.archetype).toBe('cobalt_leviathan');
      expect(profile.baseKind).toBe('understudy');
      expect(profile.maxAffixes).toBe(0);
      expect(profile.phaseShiftInvulnTicks).toBe(48);
      expect(profile.phaseShiftInvulnSeconds).toBeCloseTo(0.8, 10);
      expect(profile.shockwaveRadiusMeters).toBeGreaterThan(6);
      expect(profile.shockwaveKnockbackMeters).toBeGreaterThan(3);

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

  it('evaluates phase transitions at 66% and 33% HP and enforces playerLevel + 3 & 0-affix Boss spawn', () => {
    expect(resolveSector2BossPhase(670, 1000)).toBe(1);
    expect(resolveSector2BossPhase(660, 1000)).toBe(2);
    expect(resolveSector2BossPhase(340, 1000)).toBe(2);
    expect(resolveSector2BossPhase(330, 1000)).toBe(3);

    const noShift = evaluateSector2BossPhaseShift('ferrofluid_forge', 950, 700, 1000);
    expect(noShift.transitioned).toBe(false);
    expect(noShift.invulnTicks).toBe(0);
    expect(noShift.shockwaveTriggered).toBe(false);

    const shiftTo2 = evaluateSector2BossPhaseShift('ferrofluid_forge', 700, 650, 1000);
    expect(shiftTo2).toMatchObject({
      zoneId: 'ferrofluid_forge',
      bossId: 'copper_oxide_prime',
      bossName: 'COPPER-OXIDE PRIME',
      previousPhase: 1,
      nextPhase: 2,
      transitioned: true,
      invulnTicks: 48,
      shockwaveTriggered: true,
      arenaHazard: 'ferro_surge_channels',
      addSpawnCount: 2,
      addArchetype: 'ferrofluid_hound',
    });
    expect(shiftTo2.invulnSeconds).toBeCloseTo(0.8, 10);

    const shiftTo3 = evaluateSector2BossPhaseShift('amber_dew', 400, 310, 1000);
    expect(shiftTo3).toMatchObject({
      zoneId: 'amber_dew',
      bossId: 'amber_manifold',
      bossName: 'AMBER MANIFOLD',
      previousPhase: 2,
      nextPhase: 3,
      transitioned: true,
      invulnTicks: 48,
      shockwaveTriggered: true,
      arenaHazard: 'crucible_meltdown',
      addSpawnCount: 3,
      addArchetype: 'sodium_arc_drone',
    });

    const fixedBoss = createSector2BossSpawnSpec('sodium_lightbox');
    expect(fixedBoss.spawnLevel).toBe(10);
    expect(fixedBoss.frozenAtSpawn).toBe(true);
    expect(fixedBoss.affixes).toEqual([]);
    expect(fixedBoss.deathArchetype).toBe('cobalt_leviathan');

    const dynamicBoss = createSector2BossSpawnSpec('amber_dew', {
      dynamicScaling: true,
      playerLevel: 27,
    });
    expect(dynamicBoss.spawnLevel).toBe(30);
    expect(dynamicBoss.affixes).toEqual([]);
  });
});

describe('Sector 2 12-Affix Pools, Lv 10 Rare Unlock, Anti-Clumping & Boss Exemption', () => {
  it('includes all 12 canonical affixes in every Sector 2 zone pool', () => {
    expect(SECTOR2_AFFIX_IDS).toHaveLength(12);
    expect(new Set(SECTOR2_AFFIX_IDS)).toEqual(new Set(ENEMY_AFFIX_IDS));

    for (const zoneId of SECTOR2_ZONE_IDS) {
      const pool = SECTOR2_ZONE_AFFIX_POOLS[zoneId];
      expect(pool.bossAffixCount).toBe(0);
      expect(pool.rareUnlockLevel).toBe(10);
      expect(pool.entries).toHaveLength(12);
      const ids = pool.entries.map((e) => e.id);
      expect(new Set(ids)).toEqual(new Set(ENEMY_AFFIX_IDS));
      for (const entry of pool.entries) {
        expect(entry.weight).toBeGreaterThan(0);
        expect(entry.foundrySignature.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('enforces 0-affix Boss exemption and Lv 10 Rare affix activation across Sector 2 zones', () => {
    for (const zoneId of SECTOR2_ZONE_IDS) {
      // Bosses get 0 affixes at every level (Lv 10, 12, 14, 30, 40).
      for (const lv of [10, 12, 14, 30, 40]) {
        for (let i = 0; i < 30; i++) {
          expect(
            rollSector2EnemyAffixes({
              seed: 100 + i,
              enemyId: `boss-${zoneId}-${lv}-${i}`,
              zoneId,
              unitLevel: lv,
              category: 'boss',
            }),
          ).toEqual([]);
        }
      }

      // Sodium Lightbox Rares (Lv 8..9) get 0 affixes before Lv 10.
      for (const lv of [7, 8, 9]) {
        for (let i = 0; i < 30; i++) {
          expect(
            rollSector2EnemyAffixes({
              seed: 200 + i,
              enemyId: `rare-${zoneId}-${lv}-${i}`,
              zoneId,
              unitLevel: lv,
              category: 'rare',
            }),
          ).toEqual([]);
        }
      }

      // Ferrofluid Forge & Amber Dew Rares (Lv 10..13) roll exactly 1 affix from the 12-affix pool.
      for (const lv of [10, 11, 12, 13]) {
        const seen = new Set<string>();
        for (let i = 0; i < 80; i++) {
          const rolled = rollSector2EnemyAffixes({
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

      // Endgame dynamic scaling (Lv 30+): Rares roll 2..3 unique affixes.
      for (let i = 0; i < 40; i++) {
        const rolled = rollSector2EnemyAffixes({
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
      { id: 'boss-0', x: 10, z: 10, unitLevel: 12, category: 'boss' as const },
      { id: 'rare-1', x: 10.5, z: 10, unitLevel: 11, category: 'rare' as const },
      { id: 'rare-2', x: 11.5, z: 10, unitLevel: 11, category: 'rare' as const },
      { id: 'rare-3', x: 12.5, z: 10, unitLevel: 11, category: 'rare' as const },
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `common-${i}`,
        x: 10 + (i % 5) * 0.6,
        z: 10 + Math.floor(i / 5) * 0.6,
        unitLevel: 11,
        category: 'common' as const,
      })),
    ];

    const assignments = assignSector2PackAffixes('ferrofluid_forge', candidates, 909);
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

describe('Sector 2 Foundry Loot & Death Choreography Mappings', () => {
  it('maps Sector 2 Bosses to cobalt_leviathan (2.25 s) and Rares to Foundry death variants', () => {
    expect(SECTOR2_DEATH_CHOREOGRAPHY.bossArchetype).toBe('cobalt_leviathan');
    expect(SECTOR2_DEATH_CHOREOGRAPHY.bossDurationSeconds).toBe(2.25);

    const bossDeath = resolveSector2DeathChoreography({
      category: 'boss',
      zoneId: 'ferrofluid_forge',
    });
    expect(bossDeath).toMatchObject({
      category: 'boss',
      bossArchetype: 'cobalt_leviathan',
      rareVariant: null,
      durationSeconds: 2.25,
      residuePaint: 'CYAN',
      foleyPrefix: 'boss_death_cobalt',
    });

    const smelterRare = resolveSector2DeathChoreography({
      category: 'rare',
      zoneId: 'sodium_lightbox',
      foundryArchetype: 'foundry_smelter',
    });
    expect(smelterRare).toMatchObject({
      category: 'rare',
      bossArchetype: null,
      rareVariant: 'thermal_slag_meltdown',
      durationSeconds: 0.7,
      residuePaint: 'AMBER',
    });

    const droneRare = resolveSector2DeathChoreography({
      category: 'rare',
      zoneId: 'sodium_lightbox',
      foundryArchetype: 'sodium_arc_drone',
    });
    expect(droneRare.rareVariant).toBe('capacitor_arc_shortout');
    expect(droneRare.durationSeconds).toBe(0.52);

    const houndRare = resolveSector2DeathChoreography({
      category: 'rare',
      zoneId: 'ferrofluid_forge',
      foundryArchetype: 'ferrofluid_hound',
    });
    expect(houndRare.rareVariant).toBe('sheared_scanline_collapse');
    expect(houndRare.durationSeconds).toBe(0.56);

    const hereticRare = resolveSector2DeathChoreography({
      category: 'rare',
      zoneId: 'amber_dew',
      baseKind: 'heretic',
    });
    expect(hereticRare.rareVariant).toBe('filigree_ink_unravel');
    expect(hereticRare.durationSeconds).toBe(0.66);
  });

  it('aligns Sector 2 Foundry loot tiers with Rare (Lv 6+) and Epic (Lv 12+) unlocks', () => {
    expect(SECTOR2_LOOT_MAPPINGS.sodium_lightbox.maxEligibleTierAtZoneEntry).toBe(3);
    expect(SECTOR2_LOOT_MAPPINGS.sodium_lightbox.maxEligibleTierAtBossSpawn).toBe(3);
    expect(SECTOR2_LOOT_MAPPINGS.ferrofluid_forge.maxEligibleTierAtZoneEntry).toBe(3);
    expect(SECTOR2_LOOT_MAPPINGS.ferrofluid_forge.maxEligibleTierAtBossSpawn).toBe(4);
    expect(SECTOR2_LOOT_MAPPINGS.amber_dew.maxEligibleTierAtZoneEntry).toBe(3);
    expect(SECTOR2_LOOT_MAPPINGS.amber_dew.maxEligibleTierAtBossSpawn).toBe(4);

    // Sodium Lightbox Boss (Lv 10): capped at Tier 3 (Epic unlocks at Lv 12).
    const z4BossLoot = rollSector2ZoneLoot({
      seed: 123,
      zoneId: 'sodium_lightbox',
      category: 'boss',
      unitLevel: 10,
    });
    expect(z4BossLoot.maxEligibleTier).toBe(3);
    expect(z4BossLoot.items.length).toBeGreaterThanOrEqual(2);
    for (const item of z4BossLoot.items) {
      expect(item.tier).toBeLessThanOrEqual(3);
    }

    // Ferrofluid Forge & Amber Dew Bosses (Lv 12 / Lv 14): Tier 4 Epic unlocked + signature relic ID.
    const z5BossLoot = rollSector2ZoneLoot({
      seed: 123,
      zoneId: 'ferrofluid_forge',
      category: 'boss',
      unitLevel: 12,
    });
    expect(z5BossLoot.maxEligibleTier).toBe(4);
    expect(z5BossLoot.items[0]?.relicId).toBe('copper_ferro_carapace');

    const z6BossLoot = rollSector2ZoneLoot({
      seed: 123,
      zoneId: 'amber_dew',
      category: 'boss',
      unitLevel: 14,
    });
    expect(z6BossLoot.maxEligibleTier).toBe(4);
    expect(z6BossLoot.items[0]?.relicId).toBe('amber_crucible_lanyard');

    // Deterministic replay check.
    expect(
      rollSector2ZoneLoot({
        seed: 777,
        zoneId: 'amber_dew',
        category: 'rare',
        unitLevel: 12,
        floorIndex: 3,
      }),
    ).toEqual(
      rollSector2ZoneLoot({
        seed: 777,
        zoneId: 'amber_dew',
        category: 'rare',
        unitLevel: 12,
        floorIndex: 3,
      }),
    );
  });

  it('maintains pure headless boundaries and zero fantasy/medieval vocabulary', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/sim/enemies/sector2Roster.ts'), 'utf8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(codeOnly).not.toMatch(/from\s+['"]three/);
    expect(codeOnly).not.toMatch(/from\s+['"]\.\.\/\.\.\/(engine|game)\//);
    expect(codeOnly).not.toMatch(/\b(Math\.random|Date\.now|window|document)\b/);
    expect(src).not.toMatch(/\b(king|hydra|knight|sword|magic|arcane|spell|dragon|wizard)\b/i);
  });
});
