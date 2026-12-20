import { describe, expect, it, test } from 'vitest';
import { speciesById } from '../../../src/sim/enemies/tilesets';
import { step } from '../../../src/sim/step';
import { damageEnemy, enemyMaxHp } from '../../../src/sim/systems/combat';
import {
  deploySector1Zone,
  descendSector1Floor,
  getSector1FloorDescent,
  sceneLevel,
} from '../../../src/sim/systems/flow';
import {
  computeFloorDifficultyProfile,
  computeSector1PacingProfile,
  createSectorFloorDescent,
  descendToNextFloor,
  onFloorHostileDefeated,
  SECTOR1_FIXED_FLOORS,
  type Sector1PacingProfile,
  type Sector1PacingZoneId,
} from '../../../src/sim/systems/sectorFloorDescent';
import { Enemy, Health } from '../../../src/sim/traits';
import { SECTOR1_PACING } from '../../../src/sim/tuning';
import { actions, makeSim, must } from './helpers';

const ZONE_SEQUENCE: readonly Sector1PacingZoneId[] = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'];

function collectCampaignProfiles(): Sector1PacingProfile[] {
  const profiles: Sector1PacingProfile[] = [];
  for (const zoneId of ZONE_SEQUENCE) {
    const total = SECTOR1_FIXED_FLOORS[zoneId];
    for (let floor = 1; floor <= total; floor++) {
      profiles.push(computeSector1PacingProfile(zoneId, floor));
    }
  }
  return profiles;
}

function mustProfile(profile: Sector1PacingProfile | undefined, label: string): Sector1PacingProfile {
  if (!profile) throw new Error(`Missing profile: ${label}`);
  return profile;
}

describe('Sector 1 Campaign-Paced Difficulty Curve (Owner Decision A4)', () => {
  it('defines 3 / 4 / 5 floor curves in tuning.ts matching SECTOR1_FIXED_FLOORS', () => {
    expect(SECTOR1_PACING.corroded_noir.floors).toBe(3);
    expect(SECTOR1_PACING.subdeck_media.floors).toBe(4);
    expect(SECTOR1_PACING.cyanotype_vault.floors).toBe(5);
    expect(SECTOR1_FIXED_FLOORS).toEqual({
      corroded_noir: 3,
      subdeck_media: 4,
      cyanotype_vault: 5,
    });
  });

  it('enforces strict monotonic progression across Zone 1 (3 floors) < Zone 2 (4 floors) < Zone 3 (5 floors)', () => {
    const campaign = collectCampaignProfiles();
    expect(campaign).toHaveLength(12);

    const z1 = campaign.filter((p) => p.zoneId === 'corroded_noir');
    const z2 = campaign.filter((p) => p.zoneId === 'subdeck_media');
    const z3 = campaign.filter((p) => p.zoneId === 'cyanotype_vault');
    expect(z1).toHaveLength(3);
    expect(z2).toHaveLength(4);
    expect(z3).toHaveLength(5);

    for (let i = 1; i < campaign.length; i++) {
      const prev = mustProfile(campaign[i - 1], `campaign[${i - 1}]`);
      const curr = mustProfile(campaign[i], `campaign[${i}]`);

      expect(curr.campaignFloorIndex).toBe(prev.campaignFloorIndex + 1);
      expect(curr.packDensityMultiplier).toBeGreaterThan(prev.packDensityMultiplier);
      expect(curr.enemyHpMultiplier).toBeGreaterThan(prev.enemyHpMultiplier);
      expect(curr.enemyDamageMult).toBeGreaterThan(prev.enemyDamageMult);
      expect(curr.bossHpMultiplier).toBeGreaterThan(prev.bossHpMultiplier);
      expect(curr.bossDamageMult).toBeGreaterThan(prev.bossDamageMult);
      expect(curr.hazardWeight).toBeGreaterThan(prev.hazardWeight);
      expect(curr.lootTierBonus).toBeGreaterThan(prev.lootTierBonus);
    }

    const z1Peak = mustProfile(z1[z1.length - 1], 'z1Peak');
    const z2Start = mustProfile(z2[0], 'z2Start');
    const z2Peak = mustProfile(z2[z2.length - 1], 'z2Peak');
    const z3Start = mustProfile(z3[0], 'z3Start');

    expect(z1Peak.enemyDamageMult).toBeLessThan(z2Start.enemyDamageMult);
    expect(z1Peak.enemyHpMultiplier).toBeLessThan(z2Start.enemyHpMultiplier);
    expect(z2Peak.enemyDamageMult).toBeLessThan(z3Start.enemyDamageMult);
    expect(z2Peak.enemyHpMultiplier).toBeLessThan(z3Start.enemyHpMultiplier);
  });

  it('keeps Zone 1 (corroded_noir) Floors 1–2 forgiving for onboarding (enemyDamageMult <= 0.85)', () => {
    const f1 = computeSector1PacingProfile('corroded_noir', 1);
    const f2 = computeSector1PacingProfile('corroded_noir', 2);
    const f3 = computeSector1PacingProfile('corroded_noir', 3);

    expect(f1.pacingBand).toBe('onboarding');
    expect(f2.pacingBand).toBe('onboarding');
    expect(f1.enemyDamageMult).toBeLessThanOrEqual(0.85);
    expect(f2.enemyDamageMult).toBeLessThanOrEqual(0.85);
    expect(f1.enemyHpMultiplier).toBeGreaterThanOrEqual(1.85);
    expect(f2.enemyHpMultiplier).toBeGreaterThan(f1.enemyHpMultiplier);
    expect(f1.packDensityMultiplier).toBeLessThan(1);
    expect(f2.packDensityMultiplier).toBeLessThan(1);
    expect(f3.isFinalFloor).toBe(true);
    expect(f3.isZone3BossFloor).toBe(false);
  });

  it('provides a steady tactical ramp across Zone 2 (subdeck_media, 4 floors)', () => {
    const profiles = [1, 2, 3, 4].map((floor) => computeSector1PacingProfile('subdeck_media', floor));

    for (const p of profiles) {
      expect(p.pacingBand).toBe('tactical_ramp');
      expect(p.totalFloors).toBe(4);
      expect(p.isZone3BossFloor).toBe(false);
    }

    const first = mustProfile(profiles[0], 'z2 floor 1');
    const last = mustProfile(profiles[3], 'z2 floor 4');
    expect(first.enemyHpMultiplier).toBeGreaterThanOrEqual(1);
    expect(last.isFinalFloor).toBe(true);
    expect(last.enemyDamageMult).toBeGreaterThan(first.enemyDamageMult);
    expect(last.bossHpMultiplier).toBeGreaterThan(first.bossHpMultiplier);
  });

  it('makes Zone 3 (cyanotype_vault) Floor 5 Boss a real tactical skill check (>= 1.25)', () => {
    const z3Floors = [1, 2, 3, 4, 5].map((floor) => computeSector1PacingProfile('cyanotype_vault', floor));

    for (const p of z3Floors) {
      expect(p.pacingBand).toBe('skill_check');
      expect(p.totalFloors).toBe(5);
    }

    const bossFloor = mustProfile(z3Floors[4], 'z3 floor 5');
    expect(bossFloor.floorIndex).toBe(5);
    expect(bossFloor.isFinalFloor).toBe(true);
    expect(bossFloor.isZone3BossFloor).toBe(true);
    expect(bossFloor.enemyHpMultiplier).toBeGreaterThanOrEqual(1.25);
    expect(bossFloor.enemyDamageMult).toBeGreaterThanOrEqual(1.25);
    expect(bossFloor.bossHpMultiplier).toBeGreaterThanOrEqual(1.25);
    expect(bossFloor.bossDamageMult).toBeGreaterThanOrEqual(1.25);
    expect(bossFloor.packDensityMultiplier).toBeGreaterThanOrEqual(1.25);
  });

  it('wires Sector 1 campaign pacing into computeFloorDifficultyProfile and floor descent state', () => {
    expect(computeFloorDifficultyProfile(1, 3, 'corroded_noir')).toEqual(
      computeSector1PacingProfile('corroded_noir', 1),
    );
    expect(computeFloorDifficultyProfile(5, 5, 'cyanotype_vault')).toEqual(
      computeSector1PacingProfile('cyanotype_vault', 5),
    );

    const state = createSectorFloorDescent({
      zoneId: 'corroded_noir',
      zoneSeed: 7,
      hostiles: [{ id: 'h1', x: 1, z: 1 }],
    });
    expect(state.difficultyProfile.enemyDamageMult).toBeLessThanOrEqual(0.85);

    onFloorHostileDefeated(state, 'h1');
    const [descended] = descendToNextFloor(state, [{ id: 'h2', x: 2, z: 2 }]);
    expect(descended?.type).toBe('floorDescended');
    expect(state.difficultyProfile).toEqual(computeSector1PacingProfile('corroded_noir', 2));
    expect(state.difficultyProfile.enemyDamageMult).toBeLessThanOrEqual(0.85);
  });

  it('clamps out-of-range floor indices and handles non-Sector-1 zones deterministically', () => {
    expect(computeSector1PacingProfile('corroded_noir', 0)).toEqual(
      computeSector1PacingProfile('corroded_noir', 1),
    );
    expect(computeSector1PacingProfile('corroded_noir', 99)).toEqual(
      computeSector1PacingProfile('corroded_noir', 3),
    );

    const fallback = computeSector1PacingProfile('foundry_smelter', 2);
    expect(fallback.zoneId).toBe('foundry_smelter');
    expect(fallback.floorIndex).toBe(2);
    expect(fallback.isZone3BossFloor).toBe(false);
    expect(fallback.enemyHpMultiplier).toBeGreaterThan(1);
  });
});

function killAllEnemies(sim: ReturnType<typeof makeSim>): void {
  for (const e of [...sim.world.query(Enemy)]) {
    damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  }
}

describe('Sector 1 deploy & descent apply SECTOR1_PACING via zoneId', () => {
  test('deploySector1Zone applies corroded_noir Floor 1 pacing profile to spawned enemies instead of generic profile', () => {
    const sim = makeSim({ scene: 'hub', seed: 17 });
    const deploy = deploySector1Zone(sim, 'corroded_noir');
    expect(deploy.ok).toBe(true);
    expect(deploy.currentFloor).toBe(1);
    expect(deploy.totalFloors).toBe(3);

    const expectedProfile = computeSector1PacingProfile('corroded_noir', 1, 3);
    const genericProfile = computeFloorDifficultyProfile(1, 3);
    expect(expectedProfile.enemyHpMultiplier).toBeGreaterThan(genericProfile.enemyHpMultiplier);

    const descent = must(getSector1FloorDescent(sim));
    expect(descent.difficultyProfile).toEqual(expectedProfile);

    const spawnedEnemies = [...sim.world.query(Enemy, Health)];
    expect(spawnedEnemies.length).toBeGreaterThan(0);
    expect(spawnedEnemies.length).toBe(sim.level.spawns.length);

    const expectedLevel = sceneLevel('tenement', 1) + expectedProfile.lootTierBonus;
    for (let i = 0; i < spawnedEnemies.length; i++) {
      const entity = must(spawnedEnemies[i]);
      const spawn = must(sim.level.spawns[i]);
      const enemy = must(entity.get(Enemy));
      const health = must(entity.get(Health));
      const species = spawn.species && !spawn.elite ? speciesById(spawn.species) : undefined;
      const baseHpMult = species?.hpMult ?? 1;
      const expectedHp = Math.max(
        1,
        Math.round(
          enemyMaxHp(spawn.kind, expectedLevel, spawn.elite) * baseHpMult * expectedProfile.enemyHpMultiplier,
        ),
      );
      const genericHp = Math.max(
        1,
        Math.round(
          enemyMaxHp(spawn.kind, expectedLevel, spawn.elite) * baseHpMult * genericProfile.enemyHpMultiplier,
        ),
      );

      expect(enemy.level).toBe(expectedLevel);
      expect(health.max).toBe(expectedHp);
      expect(health.max).toBeGreaterThan(genericHp);
    }
  });

  test('descendSector1Floor applies corroded_noir Floor 2 pacing profile to spawned enemies instead of generic profile', () => {
    const sim = makeSim({ scene: 'hub', seed: 17 });
    const deploy = deploySector1Zone(sim, 'corroded_noir');
    expect(deploy.ok).toBe(true);

    killAllEnemies(sim);
    step(sim, actions());
    const descentBefore = must(getSector1FloorDescent(sim));
    expect(descentBefore.descentGateOpen).toBe(true);

    const descended = descendSector1Floor(sim);
    expect(descended.ok).toBe(true);
    expect(descended.fromFloor).toBe(1);
    expect(descended.toFloor).toBe(2);

    const expectedProfile = computeSector1PacingProfile('corroded_noir', 2, 3);
    const genericProfile = computeFloorDifficultyProfile(2, 3);
    expect(expectedProfile.enemyHpMultiplier).toBeGreaterThan(genericProfile.enemyHpMultiplier);

    const descentAfter = must(getSector1FloorDescent(sim));
    expect(descentAfter.difficultyProfile).toEqual(expectedProfile);

    const spawnedEnemies = [...sim.world.query(Enemy, Health)];
    expect(spawnedEnemies.length).toBeGreaterThan(0);
    expect(spawnedEnemies.length).toBe(sim.level.spawns.length);

    const expectedLevel = sceneLevel('tenement', 2) + expectedProfile.lootTierBonus;
    for (let i = 0; i < spawnedEnemies.length; i++) {
      const entity = must(spawnedEnemies[i]);
      const spawn = must(sim.level.spawns[i]);
      const enemy = must(entity.get(Enemy));
      const health = must(entity.get(Health));
      const species = spawn.species && !spawn.elite ? speciesById(spawn.species) : undefined;
      const baseHpMult = species?.hpMult ?? 1;
      const expectedHp = Math.max(
        1,
        Math.round(
          enemyMaxHp(spawn.kind, expectedLevel, spawn.elite) * baseHpMult * expectedProfile.enemyHpMultiplier,
        ),
      );
      const genericHp = Math.max(
        1,
        Math.round(
          enemyMaxHp(spawn.kind, expectedLevel, spawn.elite) * baseHpMult * genericProfile.enemyHpMultiplier,
        ),
      );

      expect(enemy.level).toBe(expectedLevel);
      expect(health.max).toBe(expectedHp);
      expect(health.max).toBeGreaterThan(genericHp);
    }
  });
});
