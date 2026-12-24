/** The per-floor curve reaches living enemies and bosses (Collex-tjq1). */
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { step } from '../../../src/sim/step';
import { getLiveBossState, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy, enemyMaxHp, getEnemyLiveState } from '../../../src/sim/systems/combat';
import {
  deploySector1Zone,
  descendSector1Floor,
  getSector1FloorDescent,
} from '../../../src/sim/systems/flow';
import { computeFloorDifficultyProfile } from '../../../src/sim/systems/sectorFloorDescent';
import { getPassiveSkillsState, SURVIVAL_PASSIVE_IDS } from '../../../src/sim/systems/survivalPassives';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import { actions, makeSim, must, player, refSim, spawn } from './helpers';

function killAll(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy)])
    damageEnemy(sim, e, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  step(sim, actions());
}

function toFloor(sim: SimInternal, floor: number): void {
  while (must(getSector1FloorDescent(sim)).currentFloor < floor) {
    killAll(sim);
    expect(descendSector1Floor(sim).ok).toBe(true);
  }
}

/** Health one plain stand-in of level 1 takes from the player with its first strike on this floor. */
function firstStrike(floor: number): number {
  const sim = makeSim({ seed: 77, scene: 'hub' });
  expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
  toFloor(sim, floor);
  step(sim, actions());
  const enemies = [...sim.world.query(Enemy)];
  const e = must(
    enemies.find((x) => {
      const E = must(x.get(Enemy));
      return E.kind === 'standin' && !E.elite && getEnemyLiveState(sim.world, x)?.affixes.length === 0;
    }),
  );
  for (const x of enemies) if (x !== e) x.destroy();
  e.set(Enemy, { ...must(e.get(Enemy)), level: 1, awake: true, state: 'chase' });
  const p = must(player(sim).get(Position));
  e.set(Position, { x: p.x + 0.9, z: p.z });
  for (let i = 0; i < 600; i++) {
    const h = must(player(sim).get(Health));
    player(sim).set(Health, { hp: 1000, max: Math.max(1000, h.max) });
    // armor and survival passives gained on the way down would soften the strike
    sim.p.stats.armor = 0;
    const passives = getPassiveSkillsState(sim);
    passives.overShield = 0;
    passives.carapaceStacks = 0;
    for (const id of SURVIVAL_PASSIVE_IDS) passives.unlocked[id] = false;
    step(sim, actions());
    const lost = 1000 - must(player(sim).get(Health)).hp;
    if (lost > 0) return lost;
  }
  throw new Error('no strike');
}

describe('floor difficulty on living enemies', () => {
  test('the same enemy hits harder on the last floor by the factor of the curve', () => {
    const first = computeFloorDifficultyProfile(1, 3, 'corroded_noir').enemyDamageMult;
    const last = computeFloorDifficultyProfile(3, 3, 'corroded_noir').enemyDamageMult;
    expect(last).toBeGreaterThan(first);
    expect(firstStrike(3) / firstStrike(1)).toBeCloseTo(last / first, 1);
  });

  test('the zone boss has the health and damage of its floor, and is known by its zone', () => {
    const sim = makeSim({ seed: 77, scene: 'hub' });
    deploySector1Zone(sim, 'corroded_noir');
    toFloor(sim, 3);
    killAll(sim);
    for (let i = 0; i < 200 && sim.world.query(Enemy).length === 0; i++) step(sim, actions());
    step(sim, actions());
    const boss = must(sim.world.query(Enemy)[0]);
    const E = must(boss.get(Enemy));
    const profile = computeFloorDifficultyProfile(3, 3, 'corroded_noir');
    const spec = must(TILESET_ECOLOGIES.corroded_noir).boss;
    expect(E.kind).toBe('understudy');
    expect(must(boss.get(Health)).max).toBe(
      Math.round(enemyMaxHp('understudy', E.level, false) * spec.hpMult * profile.bossHpMultiplier),
    );
    expect(must(sim.enemyExtra.get(boss)).floorDamage).toBe(profile.bossDamageMult);
    expect(getLiveBossState(sim.world, boss)).toMatchObject({ zoneKnown: true, bossName: spec.name });
  });

  test('a boss attack is scaled by the boss damage factor', () => {
    const lost = (floorDamage: number) => {
      const sim = refSim(11);
      const boss = spawn(sim, 'understudy', 12, 9, { awake: true });
      must(sim.enemyExtra.get(boss)).floorDamage = floorDamage;
      registerLiveBoss(sim, boss, { zoneId: 'corroded_noir', seed: 11 });
      let hit = 0;
      for (let i = 0; i < 600 && hit === 0; i++) {
        boss.set(Enemy, { ...must(boss.get(Enemy)), attackCooldown: 999, state: 'chase' });
        player(sim).set(Health, { hp: 1000, max: 1000 });
        step(sim, actions());
        hit = 1000 - must(player(sim).get(Health)).hp;
      }
      return hit;
    };
    expect(lost(1)).toBeGreaterThan(0);
    expect(lost(1.45) / lost(1)).toBeCloseTo(1.45, 1);
  });
});
