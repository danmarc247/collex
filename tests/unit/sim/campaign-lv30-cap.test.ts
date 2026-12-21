import { afterEach, describe, expect, test } from 'vitest';
import { isHubUnlocked, isZoneUnlocked, type WorldMapUnlockState } from '../../../src/game/hud/worldMap';
import { SECTORS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { DYNAMIC_RARITY_TIERS } from '../../../src/sim/items/dynamicRarityScaling';
import { clampLevel, MAX_LEVEL } from '../../../src/sim/items/tuning';
import {
  applySave,
  type ExtendedSaveData,
  parseSave,
  parseSaveWithDefaults,
  toSave,
} from '../../../src/sim/save';
import { damageEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import {
  getCampaignZoneEffectiveLevel,
  isPostFinaleFreeroam,
  loadLevel,
  recordFinaleBossDefeated,
} from '../../../src/sim/systems/flow';
import { grantXp, onKill, xpForLevel } from '../../../src/sim/systems/rating';
import { Enemy, Health, Run } from '../../../src/sim/traits';
import { XP } from '../../../src/sim/tuning';

const liveSims: SimInternal[] = [];

function makeSim(seed = 19, scene: 'hub' | 'tenement' | 'foundry' | 'stacks' = 'tenement'): SimInternal {
  const sim = createSim({ seed, scene }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const s of liveSims.splice(0)) destroySim(s);
});

describe('Campaign Unit Level 30 Hard Cap (CAP30-01)', () => {
  test('tuning constants enforce Lv 30 hard cap and T6 peakLevel <= 30', () => {
    expect(XP.maxLevel).toBe(30);
    expect(MAX_LEVEL).toBe(30);
    expect(clampLevel(30)).toBe(30);
    expect(clampLevel(31)).toBe(30);
    expect(clampLevel(99)).toBe(30);
    expect(DYNAMIC_RARITY_TIERS[6].peakLevel).toBe(30);
  });

  test('XP gain at Lv 29 -> 30 levels up cleanly and massive XP at Lv 30 never exceeds 30 or goes negative', () => {
    const sim = makeSim(7, 'tenement');
    const r = sim.world.get(Run);
    if (!r) throw new Error('missing Run trait');

    r.level = 29;
    r.xp = 0;
    r.xpNext = xpForLevel(29);
    sim.world.set(Run, r);

    // Level 29 -> 30 with massive overflow XP
    const leveled = grantXp(sim, xpForLevel(29) + 1_000_000);
    expect(leveled).toBe(true);
    const atCap = sim.world.get(Run);
    expect(atCap?.level).toBe(30);
    expect(atCap?.xp).toBeGreaterThanOrEqual(0);
    expect(atCap?.xp).toBe(0);

    // Further massive XP gains at Lv 30 cannot produce Lv 31+ or negative XP
    expect(grantXp(sim, 9_999_999)).toBe(false);
    expect(sim.world.get(Run)?.level).toBe(30);
    expect(sim.world.get(Run)?.xp).toBeGreaterThanOrEqual(0);

    // Direct onKill at Lv 30 never levels past 30 or makes XP negative
    onKill(sim, 30, true, true);
    expect(sim.world.get(Run)?.level).toBe(30);
    expect(sim.world.get(Run)?.xp).toBeGreaterThanOrEqual(0);

    // Killing a lower-level live-scaled enemy at Lv 30 (where targetAdded < rawAdded) never makes XP negative
    const lowEnemy = spawnEnemy(sim, 'standin', sim.level.start.x + 1, sim.level.start.z, {
      pack: 0,
      level: 1,
      elite: false,
      awake: true,
    });
    const hp = lowEnemy.get(Health)?.hp ?? 100;
    damageEnemy(sim, lowEnemy, hp * 10, {
      crit: false,
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      leech: false,
    });
    const afterLowKill = sim.world.get(Run);
    expect(afterLowKill?.level).toBe(30);
    expect(afterLowKill?.xp).toBeGreaterThanOrEqual(0);
  });

  test('toSave and parseSave clamp level <= 30 and persist finaleBossDefeated', () => {
    const sim = makeSim(23, 'hub');
    const r = sim.world.get(Run);
    if (!r) throw new Error('missing Run trait');

    // Simulate an out-of-bounds level on runtime Run trait -> toSave clamps to 30
    r.level = 45;
    r.xp = 99999;
    sim.world.set(Run, r);

    const saved = toSave(sim) as ExtendedSaveData;
    expect(saved.run.level).toBe(30);
    expect(saved.run.xp).toBe(0);
    expect(saved.finaleBossDefeated).toBeUndefined();

    const hydratedDefault = parseSaveWithDefaults(JSON.parse(JSON.stringify(saved)));
    expect(hydratedDefault).not.toBeNull();
    expect(hydratedDefault?.run.level).toBe(30);
    expect(hydratedDefault?.finaleBossDefeated).toBe(false);

    // Legacy save with level > 30 clamps cleanly to 30 on parseSave
    const legacyHighLevel = JSON.parse(JSON.stringify(saved)) as {
      run: { level: number; xp: number };
    };
    legacyHighLevel.run.level = 55;
    legacyHighLevel.run.xp = 12345;
    const parsedLegacy = parseSave(legacyHighLevel);
    expect(parsedLegacy).not.toBeNull();
    expect(parsedLegacy?.run.level).toBe(30);
    expect(parsedLegacy?.run.xp).toBe(0);

    // Invalid level <= 0 is still rejected
    const invalidZero = JSON.parse(JSON.stringify(saved)) as { run: { level: number } };
    invalidZero.run.level = 0;
    expect(parseSave(invalidZero)).toBeNull();

    // Persisting finaleBossDefeated: true through toSave -> parseSave -> parseSaveWithDefaults -> applySave
    recordFinaleBossDefeated(sim);
    expect(isPostFinaleFreeroam(sim)).toBe(true);
    const finaleSave = toSave(sim) as ExtendedSaveData;
    expect(finaleSave.finaleBossDefeated).toBe(true);

    const parsedFinale = parseSave(JSON.parse(JSON.stringify(finaleSave)));
    expect(parsedFinale?.finaleBossDefeated).toBe(true);

    const hydratedFinale = parseSaveWithDefaults(JSON.parse(JSON.stringify(finaleSave)));
    expect(hydratedFinale?.finaleBossDefeated).toBe(true);

    const restoredSim = makeSim(23, 'hub');
    expect(isPostFinaleFreeroam(restoredSim)).toBe(false);
    const applied = applySave(restoredSim, parsedFinale);
    expect(applied.finaleBossDefeated).toBe(true);
    expect(isPostFinaleFreeroam(restoredSim)).toBe(true);
  });
});

describe('Post-Finale Lv 30 Freeroam Unlock (CAP30-01)', () => {
  test('recordFinaleBossDefeated scales all campaign zones to the level of the player', () => {
    const sim = makeSim(31, 'hub');
    expect(isPostFinaleFreeroam(sim)).toBe(false);

    // Before finale defeat: fixed campaign base levels (clamped to 1..30)
    expect(getCampaignZoneEffectiveLevel(sim, 1)).toBe(1);
    expect(getCampaignZoneEffectiveLevel(sim, 8)).toBe(8);
    expect(getCampaignZoneEffectiveLevel(sim, 18)).toBe(18);
    expect(getCampaignZoneEffectiveLevel(sim, 29)).toBe(29);
    expect(getCampaignZoneEffectiveLevel(sim, 40)).toBe(30);

    // After finale defeat: every campaign zone scales to the player's level
    const r = sim.world.get(Run);
    if (r) sim.world.set(Run, { ...r, level: 28 });
    expect(recordFinaleBossDefeated(sim)).toBe(true);
    expect(isPostFinaleFreeroam(sim)).toBe(true);
    for (const baseLevel of [1, 3, 7, 14, 21, 28, 30]) {
      expect(getCampaignZoneEffectiveLevel(sim, baseLevel)).toBe(28);
    }

    // Entering a low-level scene (tenement) in post-finale freeroam spawns enemies at the player's level
    loadLevel(sim, 'tenement', 0);
    const enemies = [...sim.world.query(Enemy)];
    expect(enemies.length).toBeGreaterThan(0);
    for (const e of enemies) {
      expect(e.get(Enemy)?.level).toBe(28);
    }
  });

  test('worldMap unlocks all 5 Sectors, 5 Outposts, and 16 Zones when finaleBossDefeated is true (without devOverride)', () => {
    const lockedState: WorldMapUnlockState = {
      clearedZones: [],
      outpost2Authorized: false,
      finaleBossDefeated: false,
    };
    expect(isHubUnlocked(1, lockedState, false)).toBe(true);
    expect(isHubUnlocked(2, lockedState, false)).toBe(false);
    expect(isHubUnlocked(5, lockedState, false)).toBe(false);

    const freeroamState: WorldMapUnlockState = {
      clearedZones: [],
      outpost2Authorized: false,
      finaleBossDefeated: true,
    };

    let unlockedHubs = 0;
    let unlockedZones = 0;
    for (const group of SECTORS) {
      expect(isHubUnlocked(group.sector, freeroamState, false)).toBe(true);
      unlockedHubs++;
      const allZones: TilesetId[] = [...group.zones, ...(group.finale ? [group.finale] : [])];
      for (const [zoneIdx] of allZones.entries()) {
        expect(isZoneUnlocked(group.sector, zoneIdx, allZones, freeroamState, false)).toBe(true);
        unlockedZones++;
      }
    }
    expect(unlockedHubs).toBe(5);
    expect(unlockedZones).toBe(16);
  });
});
