/** How long a zone boss lasts against a scripted player with gear of the zone's level (Collex-zo1j). */
import { describe, expect, test } from 'vitest';
import {
  sector1Adapter,
  sector2Adapter,
  sector3Adapter,
  sector4Adapter,
  sector5Adapter,
} from '../../../src/sim/content';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { generateItem } from '../../../src/sim/items';
import type { WeaponClass } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { BOSS_LEVEL_DELTA } from '../../../src/sim/systems/enemyLevelScaling';
import { refreshStats } from '../../../src/sim/systems/flow';
import {
  computeFloorDifficultyProfile,
  resolveZoneFloorCount,
} from '../../../src/sim/systems/sectorFloorDescent';
import { Health, Position, Run } from '../../../src/sim/traits';
import { actions, inv, invulnerable, must, player, runState } from './helpers';

/** The player gains about two levels in a zone before its boss (campaign-zone-level-table.md). */
const LEVELS_GAINED_IN_ZONE = 2;
const SECTORS = [sector1Adapter, sector2Adapter, sector3Adapter, sector4Adapter, sector5Adapter];

function zoneLevel(zoneId: string): number {
  for (const sector of SECTORS) {
    const zone = sector.zones.find((z) => z.id === zoneId);
    if (zone) return zone.targetLevel;
  }
  throw new Error(`unknown zone ${zoneId}`);
}

/** Seconds until the boss is dead. The player walks up to it and attacks all the time, and cannot die. */
function fightSeconds(zoneId: string, weaponClass: WeaponClass, seed: number): number {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  // so the abilities of the boss and its helpers run, as in play
  sim.level.tilesetId = zoneId;
  const level = zoneLevel(zoneId);
  const playerLevel = level + LEVELS_GAINED_IN_ZONE;
  // no Epic or better: those come late and would make the shortest fights shorter still
  const tier = level < 3 ? 1 : level < 5 ? 2 : 3;
  sim.world.set(Run, { ...runState(sim), level: playerLevel });
  const bag = inv(sim);
  for (const kind of ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const)
    bag.equipped[kind] = generateItem(sim.rng.loot, bag, {
      tier,
      level: playerLevel,
      kind,
      ...(kind === 'weapon' ? { weaponClass } : {}),
    });
  refreshStats(sim);
  const floors = resolveZoneFloorCount(seed, zoneId);
  const profile = computeFloorDifficultyProfile(floors, floors, zoneId);
  const boss = spawnEnemy(sim, 'understudy', 12, 9, {
    pack: 9999,
    elite: false,
    level: level + BOSS_LEVEL_DELTA,
    awake: true,
    hpMult: must(TILESET_ECOLOGIES[zoneId]).boss.hpMult * profile.bossHpMultiplier,
  });
  registerLiveBoss(sim, boss, { zoneId });
  for (let n = 0; n < 60 * 1200; n++) {
    if (!sim.world.has(boss) || (boss.get(Health)?.hp ?? 0) <= 0) {
      destroySim(sim);
      return n / 60;
    }
    const b = must(boss.get(Position));
    const p = must(player(sim).get(Position));
    invulnerable(sim, 10);
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    const walk = d > 2.2;
    step(
      sim,
      actions({
        aimX: b.x,
        aimZ: b.z,
        moveX: walk ? (b.x - p.x) / d : 0,
        moveZ: walk ? (b.z - p.z) / d : 0,
        attack: true,
      }),
    );
  }
  return Number.POSITIVE_INFINITY;
}

describe('zone boss fight length', () => {
  test.each(['corroded_noir', 'subdeck_media', 'cyanotype_vault'])(
    'the boss of %s lasts 60 to 180 s against the starter weapon class',
    (zoneId) => {
      const seconds = fightSeconds(zoneId, 'halberd', 7);
      expect(seconds).toBeGreaterThanOrEqual(60);
      expect(seconds).toBeLessThanOrEqual(180);
    },
    60_000,
  );

  // the longest and the shortest of the three classes the target is for; rifles are Collex-5jiv
  test.each(
    [
      'white_void',
      'schematic_vellum',
      'frost_monolith',
      'splintered_web',
      'astrolabe_abyss',
      'synaptic_cortex',
    ].flatMap((zoneId) => [[zoneId, 'halberd'] as const, [zoneId, 'shotgun'] as const]),
  )(
    'the boss of %s lasts 60 to 180 s against a %s',
    (zoneId, weaponClass) => {
      const seconds = fightSeconds(zoneId, weaponClass, 7);
      expect(seconds).toBeGreaterThanOrEqual(60);
      expect(seconds).toBeLessThanOrEqual(180);
    },
    60_000,
  );
});
