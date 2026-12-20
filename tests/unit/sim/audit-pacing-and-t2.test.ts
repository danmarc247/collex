import { describe, expect, test } from 'vitest';
import { speciesById } from '../../../src/sim/enemies/tilesets';
import { AFFIX_BY_ID, isConditional } from '../../../src/sim/items/affixes';
import { generateItem, rerollAffix } from '../../../src/sim/items/generate';
import { ITEM_SLOTS, type WeaponClass } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';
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
} from '../../../src/sim/systems/sectorFloorDescent';
import { Enemy, Health } from '../../../src/sim/traits';
import { actions, makeSim, must } from './helpers';

function killAllEnemies(sim: ReturnType<typeof makeSim>): void {
  for (const e of [...sim.world.query(Enemy)]) {
    damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  }
}

describe('AUDIT-02 P1: T2 itemization direct-stat guardrails', () => {
  test('T1 (Common) has 0 affixes and T2 (Uncommon) rolls 1–2 flat/plain affixes with zero conditionals across all slots and weapon classes', () => {
    const rng = createRng(20260418);
    const inv = { nextId: 1 };
    const weaponClasses: readonly WeaponClass[] = ['halberd', 'baton', 'shotgun', 'rifle', 'proptool'];

    for (const slot of ITEM_SLOTS) {
      for (let i = 0; i < 10; i++) {
        const wc = slot === 'weapon' ? weaponClasses[i % weaponClasses.length] : undefined;
        const t1 = generateItem(rng, inv, { tier: 1, level: 1 + (i % 10), kind: slot, weaponClass: wc });
        expect(t1.affixes).toHaveLength(0);

        const t2 = generateItem(rng, inv, {
          tier: 2,
          level: 1 + (i % 10),
          kind: slot,
          weaponClass: wc,
          allowExotic: wc === 'proptool',
        });
        expect(t2.affixes.length).toBeGreaterThanOrEqual(1);
        expect(t2.affixes.length).toBeLessThanOrEqual(2);
        for (const af of t2.affixes) {
          expect(isConditional(af.id)).toBe(false);
          const group = AFFIX_BY_ID.get(af.id)?.group;
          expect(group === 'flat' || group === 'plain').toBe(true);
        }
      }
    }
  });

  test('rerolling a T2 affix never introduces a conditional affix', () => {
    const rng = createRng(9911);
    const inv = { nextId: 1 };
    for (const slot of ITEM_SLOTS) {
      const item = generateItem(rng, inv, { tier: 2, level: 5, kind: slot });
      for (let r = 0; r < 10; r++) {
        rerollAffix(rng, item, 0);
        for (const af of item.affixes) {
          expect(isConditional(af.id)).toBe(false);
          const group = AFFIX_BY_ID.get(af.id)?.group;
          expect(group === 'flat' || group === 'plain').toBe(true);
        }
      }
    }
  });

  test('T4+ still rolls conditional affixes and T3/T5/T6 still include refund affixes', () => {
    const rng = createRng(7744);
    const inv = { nextId: 1 };

    let t4Conditionals = 0;
    for (let i = 0; i < 60; i++) {
      const item = generateItem(rng, inv, { tier: 4, level: 12 });
      t4Conditionals += item.affixes.filter((af) => isConditional(af.id)).length;
    }
    expect(t4Conditionals).toBeGreaterThan(0);

    for (const tier of [3, 5, 6] as const) {
      const item = generateItem(rng, inv, { tier, level: 15 });
      expect(item.affixes.some((af) => AFFIX_BY_ID.get(af.id)?.group === 'refund')).toBe(true);
    }
  });
});

describe('AUDIT-02 P1: Sector 1 deploy & descent apply SECTOR1_PACING via zoneId', () => {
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
