import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACT3_ENEMY_KINDS, ACT3_ENEMY_ROSTER } from '../../../src/sim/enemies/act3GalleryRoster';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import {
  assignSector3PackAffixes,
  buildSector3ZonePack,
  createSector3BossSpawnSpec,
  evaluateSector3BossPhaseShift,
  isSector3ZoneId,
  resolveGalleryArchetypeForSpecies,
  resolveSector3ActiveLevel,
  resolveSector3AttackRole,
  resolveSector3BossPhase,
  resolveSector3BossSpawnLevel,
  resolveSector3DeathChoreography,
  resolveSector3NameplateEnergy,
  rollSector3EnemyAffixes,
  rollSector3ZoneLoot,
  SECTOR3_AFFIX_IDS,
  SECTOR3_BOSS_LEVEL_DELTA,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR3_BOSS_PHASE_THRESHOLDS,
  SECTOR3_CODE,
  SECTOR3_DEATH_CHOREOGRAPHY,
  SECTOR3_EPIC_DROP_UNLOCK_LEVEL,
  SECTOR3_GALLERY_ARCHETYPES,
  SECTOR3_HUB_ID,
  SECTOR3_ID,
  SECTOR3_KEYSTONE_UNLOCK_LEVEL,
  SECTOR3_LEGENDARY_DROP_UNLOCK_LEVEL,
  SECTOR3_LOOT_MAPPINGS,
  SECTOR3_NAME,
  SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
  SECTOR3_STEP_SECONDS,
  SECTOR3_ZONE_AFFIX_POOLS,
  SECTOR3_ZONE_BOSS_PROFILES,
  SECTOR3_ZONE_ECOLOGIES,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LEVEL_TABLE,
} from '../../../src/sim/enemies/sector3Roster';
import {
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  ENEMY_AFFIX_IDS,
} from '../../../src/sim/systems/enemyAffixes';

describe('Sector 3 Gallery Progression Table, Archetypes & Ecology', () => {
  it('matches canonical Sector 3 zone progression, fixed levels, and Boss +3 spawn rules', () => {
    expect(SECTOR3_ID).toBe(3);
    expect(SECTOR3_CODE).toBe('III');
    expect(SECTOR3_NAME).toBe('SECTOR III — GALLERY & OPTIC');
    expect(SECTOR3_HUB_ID).toBe('hub_gallery');
    expect(SECTOR3_ZONE_IDS).toEqual(['bloom_gallery', 'triptych_monolith', 'polarized_prism']);
    expect(SECTOR3_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
    expect(SECTOR3_BOSS_LEVEL_DELTA).toBe(3);
    expect(SECTOR3_RARE_AFFIX_UNLOCK_LEVEL).toBe(10);
    expect(SECTOR3_EPIC_DROP_UNLOCK_LEVEL).toBe(12);
    expect(SECTOR3_KEYSTONE_UNLOCK_LEVEL).toBe(16);
    expect(SECTOR3_LEGENDARY_DROP_UNLOCK_LEVEL).toBe(18);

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

    expect(isSector3ZoneId('bloom_gallery')).toBe(true);
    expect(isSector3ZoneId('triptych_monolith')).toBe(true);
    expect(isSector3ZoneId('polarized_prism')).toBe(true);
    expect(isSector3ZoneId('sodium_lightbox')).toBe(false);

    // Fixed campaign pass ignores playerLevel unless dynamicScaling is enabled.
    expect(resolveSector3ActiveLevel('bloom_gallery', { playerLevel: 25 })).toBe(13);
    expect(resolveSector3ActiveLevel('bloom_gallery', { dynamicScaling: true, playerLevel: 27 })).toBe(27);
    expect(resolveSector3BossSpawnLevel(13)).toBe(16);
    expect(resolveSector3BossSpawnLevel(15)).toBe(18);
    expect(resolveSector3BossSpawnLevel(17)).toBe(20);
    expect(resolveSector3BossSpawnLevel(27)).toBe(30);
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

      // Elite tier elevates attack role to 'elite' and increases shield ratio.
      expect(resolveSector3AttackRole(kind, 'elite')).toBe('elite');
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
      const zoneEco = SECTOR3_ZONE_ECOLOGIES[zoneId];
      const baseEco = TILESET_ECOLOGIES[zoneId];
      expect(baseEco).toBeDefined();
      expect(zoneEco.ecology).toBe(baseEco);
      expect(zoneEco.ecology.swarm).toHaveLength(3);
      expect(zoneEco.ecology.core).toHaveLength(6);
      expect(zoneEco.ecology.heavy).toHaveLength(4);
      expect(zoneEco.ecology.elite).toHaveLength(2);
      expect(zoneEco.ecology.boss.archetype).toBe('chrome_dreadnought');

      for (const spec of [
        ...zoneEco.ecology.swarm,
        ...zoneEco.ecology.core,
        ...zoneEco.ecology.heavy,
        ...zoneEco.ecology.elite,
      ]) {
        const mapped = resolveGalleryArchetypeForSpecies(spec);
        expect(ACT3_ENEMY_KINDS).toContain(mapped);
      }
    }
  });

  it('deterministically builds Sector 3 packs with frozen -2..+2 spawn levels, silhouettes, and nameplate shields', () => {
    for (const zoneId of SECTOR3_ZONE_IDS) {
      const packA = buildSector3ZonePack({
        seed: 909,
        zoneId,
        floorIndex: 2,
        packIndex: 1,
      });
      const packB = buildSector3ZonePack({
        seed: 909,
        zoneId,
        floorIndex: 2,
        packIndex: 1,
      });
      expect(packA).toEqual(packB);

      const roster = SECTOR3_ZONE_ECOLOGIES[zoneId];
      const expectedLevel = SECTOR3_ZONE_LEVEL_TABLE[zoneId].fixedZoneLevel;
      expect(packA.activeZoneLevel).toBe(expectedLevel);
      expect(packA.members.length).toBeGreaterThanOrEqual(roster.packSizeRange[0]);
      expect(packA.members.length).toBeLessThanOrEqual(roster.packSizeRange[1]);

      for (const member of packA.members) {
        expect(member.frozenAtSpawn).toBe(true);
        expect(member.spawnLevel).toBeGreaterThanOrEqual(Math.max(1, expectedLevel - 2));
        expect(member.spawnLevel).toBeLessThanOrEqual(expectedLevel + 2);
        expect(ACT3_ENEMY_KINDS).toContain(member.galleryArchetype);
        expect(member.silhouette).toBe(SECTOR3_GALLERY_ARCHETYPES[member.galleryArchetype].silhouette);
        expect(member.maxHp).toBeGreaterThan(0);
        expect(member.nameplateEnergy.hasEnergyShield).toBe(true);
        expect(member.nameplateEnergy.maxShield).toBeGreaterThan(0);
        if (member.tier === 'elite') {
          expect(member.attackRole).toBe('elite');
        }
      }
    }
  });
});

describe('Sector 3 3-Phase Gallery Zone Boss Profiles', () => {
  it('defines 3-phase profiles with 48-tick (0.8 s) invuln, shockwave knockback at 66%/33% HP, and isBoss metadata', () => {
    expect(SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS).toBe(48);
    expect(SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS).toBeCloseTo(0.8, 10);
    expect(SECTOR3_BOSS_PHASE_THRESHOLDS.phase2MaxRatio).toBe(0.66);
    expect(SECTOR3_BOSS_PHASE_THRESHOLDS.phase3MaxRatio).toBe(0.33);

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

  it('evaluates phase transitions at 66% and 33% HP and enforces playerLevel + 3 & 0-affix Boss spawn', () => {
    expect(resolveSector3BossPhase(670, 1000)).toBe(1);
    expect(resolveSector3BossPhase(660, 1000)).toBe(2);
    expect(resolveSector3BossPhase(340, 1000)).toBe(2);
    expect(resolveSector3BossPhase(330, 1000)).toBe(3);

    const noShift = evaluateSector3BossPhaseShift('triptych_monolith', 950, 700, 1000);
    expect(noShift.transitioned).toBe(false);
    expect(noShift.invulnTicks).toBe(0);
    expect(noShift.shockwaveTriggered).toBe(false);

    const shiftTo2 = evaluateSector3BossPhaseShift('triptych_monolith', 700, 650, 1000);
    expect(shiftTo2).toMatchObject({
      zoneId: 'triptych_monolith',
      bossId: 'three_panel_warden',
      bossName: 'THE THREE-PANEL WARDEN',
      previousPhase: 1,
      nextPhase: 2,
      transitioned: true,
      invulnTicks: 48,
      shockwaveTriggered: true,
      arenaHazard: 'triptych_mirror_walls',
      addSpawnCount: 2,
      addArchetype: 'monolith_warden',
    });
    expect(shiftTo2.invulnSeconds).toBeCloseTo(0.8, 10);

    const shiftTo3 = evaluateSector3BossPhaseShift('polarized_prism', 400, 310, 1000);
    expect(shiftTo3).toMatchObject({
      zoneId: 'polarized_prism',
      bossId: 'ruby_chevron_prime',
      bossName: 'RUBY CHEVRON PRIME',
      previousPhase: 2,
      nextPhase: 3,
      transitioned: true,
      invulnTicks: 48,
      shockwaveTriggered: true,
      arenaHazard: 'prismatic_laser_grid',
      addSpawnCount: 3,
      addArchetype: 'refractive_sentinel',
    });

    const fixedBoss = createSector3BossSpawnSpec('bloom_gallery');
    expect(fixedBoss.isBoss).toBe(true);
    expect(fixedBoss.spawnLevel).toBe(16);
    expect(fixedBoss.frozenAtSpawn).toBe(true);
    expect(fixedBoss.affixes).toEqual([]);
    expect(fixedBoss.deathArchetype).toBe('chrome_dreadnought');
    expect(fixedBoss.lootProfileId).toBe('act3_zone_boss');
    expect(fixedBoss.maxShield).toBeGreaterThan(0);

    const dynamicBoss = createSector3BossSpawnSpec('polarized_prism', {
      dynamicScaling: true,
      playerLevel: 27,
    });
    expect(dynamicBoss.spawnLevel).toBe(30);
    expect(dynamicBoss.affixes).toEqual([]);
    expect(dynamicBoss.isBoss).toBe(true);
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

describe('Sector 3 Gallery Loot, Death Choreography & Pure Sim Boundaries', () => {
  it('maps Sector 3 Bosses to chrome_dreadnought (2.35 s) and Rares to Gallery death variants', () => {
    expect(SECTOR3_DEATH_CHOREOGRAPHY.bossArchetype).toBe('chrome_dreadnought');
    expect(SECTOR3_DEATH_CHOREOGRAPHY.bossDurationSeconds).toBe(2.35);

    const bossDeath = resolveSector3DeathChoreography({
      category: 'boss',
      zoneId: 'polarized_prism',
    });
    expect(bossDeath).toMatchObject({
      category: 'boss',
      bossArchetype: 'chrome_dreadnought',
      rareVariant: null,
      durationSeconds: 2.35,
      residuePaint: 'CRIMSON',
      foleyPrefix: 'boss_death_chrome',
    });

    const sentinelRare = resolveSector3DeathChoreography({
      category: 'rare',
      zoneId: 'bloom_gallery',
      galleryArchetype: 'refractive_sentinel',
    });
    expect(sentinelRare).toMatchObject({
      category: 'rare',
      bossArchetype: null,
      rareVariant: 'prism_refraction_shatter',
      durationSeconds: 0.68,
      residuePaint: 'CYAN',
    });

    const projectorRare = resolveSector3DeathChoreography({
      category: 'rare',
      zoneId: 'triptych_monolith',
      galleryArchetype: 'prism_caster',
    });
    expect(projectorRare.rareVariant).toBe('capacitor_arc_shortout');
    expect(projectorRare.durationSeconds).toBe(0.52);

    const stalkerRare = resolveSector3DeathChoreography({
      category: 'rare',
      zoneId: 'polarized_prism',
      galleryArchetype: 'optic_stalker',
    });
    expect(stalkerRare.rareVariant).toBe('sheared_scanline_collapse');
    expect(stalkerRare.durationSeconds).toBe(0.56);

    const wardenRare = resolveSector3DeathChoreography({
      category: 'rare',
      zoneId: 'triptych_monolith',
      galleryArchetype: 'monolith_warden',
    });
    expect(wardenRare.rareVariant).toBe('filigree_ink_unravel');
    expect(wardenRare.durationSeconds).toBe(0.66);
  });

  it('aligns Sector 3 Gallery loot tiers with Epic (Lv 12+) and Legendary (Lv 18+) unlocks and guaranteed isBoss profile', () => {
    expect(SECTOR3_LOOT_MAPPINGS.bloom_gallery.maxEligibleTierAtZoneEntry).toBe(4);
    expect(SECTOR3_LOOT_MAPPINGS.bloom_gallery.maxEligibleTierAtBossSpawn).toBe(4);
    expect(SECTOR3_LOOT_MAPPINGS.triptych_monolith.maxEligibleTierAtZoneEntry).toBe(4);
    expect(SECTOR3_LOOT_MAPPINGS.triptych_monolith.maxEligibleTierAtBossSpawn).toBe(5);
    expect(SECTOR3_LOOT_MAPPINGS.polarized_prism.maxEligibleTierAtZoneEntry).toBe(4);
    expect(SECTOR3_LOOT_MAPPINGS.polarized_prism.maxEligibleTierAtBossSpawn).toBe(5);

    const z7BossLoot = rollSector3ZoneLoot({
      seed: 123,
      zoneId: 'bloom_gallery',
      category: 'boss',
      unitLevel: 16,
    });
    expect(z7BossLoot.isBoss).toBe(true);
    expect(z7BossLoot.rewardProfileId).toBe('act3_zone_boss');
    expect(z7BossLoot.maxEligibleTier).toBe(4);
    expect(z7BossLoot.items.length).toBeGreaterThanOrEqual(2);
    expect(z7BossLoot.items[0]?.relicId).toBe('uv_choreographer_prism');
    for (const item of z7BossLoot.items) {
      expect(item.tier).toBeLessThanOrEqual(4);
    }

    const z8BossLoot = rollSector3ZoneLoot({
      seed: 123,
      zoneId: 'triptych_monolith',
      category: 'boss',
      unitLevel: 18,
    });
    expect(z8BossLoot.isBoss).toBe(true);
    expect(z8BossLoot.rewardProfileId).toBe('act3_zone_boss');
    expect(z8BossLoot.maxEligibleTier).toBe(5);
    expect(z8BossLoot.items[0]?.relicId).toBe('triptych_monolith_plate');

    const z9BossLoot = rollSector3ZoneLoot({
      seed: 123,
      zoneId: 'polarized_prism',
      category: 'boss',
      unitLevel: 20,
    });
    expect(z9BossLoot.isBoss).toBe(true);
    expect(z9BossLoot.rewardProfileId).toBe('act3_zone_boss');
    expect(z9BossLoot.maxEligibleTier).toBe(5);
    expect(z9BossLoot.items[0]?.relicId).toBe('ruby_chevron_optics');

    // Deterministic replay check.
    expect(
      rollSector3ZoneLoot({
        seed: 777,
        zoneId: 'polarized_prism',
        category: 'rare',
        unitLevel: 17,
        floorIndex: 3,
      }),
    ).toEqual(
      rollSector3ZoneLoot({
        seed: 777,
        zoneId: 'polarized_prism',
        category: 'rare',
        unitLevel: 17,
        floorIndex: 3,
      }),
    );
  });

  it('maintains pure headless boundaries and zero fantasy/medieval vocabulary', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/sim/enemies/sector3Roster.ts'), 'utf8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(codeOnly).not.toMatch(/from\s+['"]three/);
    expect(codeOnly).not.toMatch(/from\s+['"]\.\.\/\.\.\/(engine|game)\//);
    expect(codeOnly).not.toMatch(/\b(Math\.random|Date\.now|window|document)\b/);
    expect(src).not.toMatch(
      /\b(king|hydra|knight|sword|magic|arcane|spell|dragon|wizard|mana|goblin|curse|sorcerer|demon|mythic|enchant|rune|alchemy)\b/i,
    );
  });
});
