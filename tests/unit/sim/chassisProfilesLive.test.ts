import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { sheet } from '../../../src/sim/items';
import { STAT_KEYS } from '../../../src/sim/items/types';
import { parseSave, parseSaveWithDefaults, resolveSaveDefaults, toSave } from '../../../src/sim/save';
import {
  CHASSIS_PROFILE_IDS,
  CHASSIS_PROFILES,
  type ChassisProfileId,
  computeChassisProfileModifiers,
  DEFAULT_CHASSIS_PROFILE_ID,
  getActiveChassisProfile,
  getActiveChassisProfileModifiers,
  getChassisRespecCost,
  setActiveChassisProfile,
  syncChassisProfileStats,
} from '../../../src/sim/systems/chassisProfiles';
import { refreshStats } from '../../../src/sim/systems/flow';
import { Inventory, Run } from '../../../src/sim/world/traits';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 17, save?: Parameters<typeof createSim>[0]['save']): SimInternal {
  const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) {
    destroySim(sim);
  }
});

function withCharacterLevel(sim: SimInternal, level: number): void {
  const run = sim.world.get(Run);
  if (!run) throw new Error('missing Run trait');
  sim.world.set(Run, { ...run, level });
}

describe('live Chassis Profile derivation, respec cost, and save round-trip', () => {
  test('combat reuses immutable modifiers until a level or chassis change, independently per world', () => {
    const sim = makeTestSim();
    const other = makeTestSim();
    const read = () => getActiveChassisProfileModifiers(sim);
    const early = read();
    expect(read()).toBe(early);
    expect(syncChassisProfileStats(sim)).toBe(early);
    for (const value of [early, early.stats, early.mechanics]) expect(Object.isFrozen(value)).toBe(true);
    withCharacterLevel(sim, 6);
    const mid = read();
    expect(mid).toEqual(computeChassisProfileModifiers('vanguard_breacher', 6));
    expect(read()).toBe(mid);
    const changed = setActiveChassisProfile(sim, CHASSIS_PROFILE_IDS[1]);
    expect(read()).toBe(changed);
    expect(changed.profileId).not.toBe(mid.profileId);
    expect(getActiveChassisProfileModifiers(other)).toEqual(early);
    withCharacterLevel(sim, 1);
    expect(read()).toEqual(computeChassisProfileModifiers(changed.profileId, 1));
  });

  test('getChassisRespecCost is 0 (FREE) for unitLevel <= 10 and scales Scrap fee for unitLevel > 10', () => {
    expect(getChassisRespecCost(0)).toBe(0);
    expect(getChassisRespecCost(-3)).toBe(0);
    expect(getChassisRespecCost(Number.NaN)).toBe(0);
    for (let lv = 1; lv <= 10; lv++) {
      expect(getChassisRespecCost(lv)).toBe(0);
    }

    let prev = 0;
    for (let lv = 11; lv <= 30; lv++) {
      const fee = getChassisRespecCost(lv);
      const expected = Math.round(40 + (lv - 10) * 15);
      expect(fee).toBe(expected);
      expect(fee).toBeGreaterThan(0);
      expect(fee).toBeGreaterThan(prev);
      prev = fee;
    }
  });

  test('createSim initializes active Chassis Profile to vanguard_breacher by default and derives live stats', () => {
    const sim = makeTestSim(23);
    expect(getActiveChassisProfile(sim)).toBe(DEFAULT_CHASSIS_PROFILE_ID);
    expect(getActiveChassisProfile(sim)).toBe('vanguard_breacher');

    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');
    const gearOnly = sheet(inv.equipped);

    expect(sim.p.stats.staggerPct).toBe((gearOnly.staggerPct ?? 0) + 4);
    expect(getActiveChassisProfileModifiers(sim)).toEqual(
      computeChassisProfileModifiers('vanguard_breacher', 1),
    );
  });

  test('live stat derivation covers early (Lv 1..5), mid (Lv 6..15), and endgame (Lv 16+) curves across all three profiles', () => {
    const levels = [1, 5, 6, 10, 15, 16, 25] as const;

    for (const lv of levels) {
      const sim = makeTestSim(41);
      const inv = sim.world.get(Inventory);
      if (!inv) throw new Error('missing Inventory');
      const gearOnly = sheet(inv.equipped);

      withCharacterLevel(sim, lv);

      for (const profileId of CHASSIS_PROFILE_IDS) {
        const mods = setActiveChassisProfile(sim, profileId);
        expect(getActiveChassisProfile(sim)).toBe(profileId);
        expect(mods.characterLevel).toBe(lv);
        expect(mods.profileId).toBe(profileId);

        if (lv <= 5) {
          expect(mods.stage).toBe('early');
          expect(mods.midPerkUnlocked).toBe(false);
          expect(mods.endgameKeystoneUnlocked).toBe(false);
        } else if (lv <= 15) {
          expect(mods.stage).toBe('mid');
          expect(mods.midPerkUnlocked).toBe(true);
          expect(mods.endgameKeystoneUnlocked).toBe(false);
        } else {
          expect(mods.stage).toBe('endgame');
          expect(mods.midPerkUnlocked).toBe(true);
          expect(mods.endgameKeystoneUnlocked).toBe(true);
        }

        // Verify sim.p.stats matches gearOnly + active profile curve without residual drift
        for (const key of STAT_KEYS) {
          const expected = (gearOnly[key] ?? 0) + (mods.stats[key] ?? 0);
          expect(sim.p.stats[key] ?? 0).toBe(expected);
        }
      }
    }
  });

  test('switching Chassis Profiles live preserves all equipped items and avoids double-counting', () => {
    const sim = makeTestSim(99);
    withCharacterLevel(sim, 18);
    syncChassisProfileStats(sim);

    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');
    const equippedSnapshot = structuredClone(inv.equipped);
    const gearOnly = sheet(inv.equipped);

    // Cycle repeatedly through all profiles and verify exact stats and untouched gear
    const sequence: ChassisProfileId[] = [
      'arc_technician',
      'optic_marksman',
      'vanguard_breacher',
      'optic_marksman',
      'arc_technician',
    ];

    for (const profileId of sequence) {
      const mods = setActiveChassisProfile(sim, profileId);
      expect(getActiveChassisProfile(sim)).toBe(profileId);
      expect(inv.equipped).toEqual(equippedSnapshot);

      for (const key of STAT_KEYS) {
        expect(sim.p.stats[key] ?? 0).toBe((gearOnly[key] ?? 0) + (mods.stats[key] ?? 0));
      }
    }

    // Re-syncing after a full equipment + passive refresh applies the active profile exactly once
    refreshStats(sim);
    const baselineAfterRefresh = structuredClone(sim.p.stats);
    const resynced = syncChassisProfileStats(sim);
    for (const key of STAT_KEYS) {
      expect(sim.p.stats[key] ?? 0).toBe(baselineAfterRefresh[key] ?? 0);
    }
    expect(resynced.stats).toEqual(setActiveChassisProfile(sim, 'arc_technician').stats);

    // Verify display names remain accurate for all three profiles
    expect(CHASSIS_PROFILES.vanguard_breacher.name).toBe('Vanguard Breacher');
    expect(CHASSIS_PROFILES.arc_technician.name).toBe('Arc Technician');
    expect(CHASSIS_PROFILES.optic_marksman.name).toBe('Optic Marksman');
  });

  test('save.ts round-trips active chassisProfile, defaults omitted legacy saves, and rejects invalid profiles', () => {
    const sim = makeTestSim(73);
    withCharacterLevel(sim, 16);
    setActiveChassisProfile(sim, 'optic_marksman');

    const saved = toSave(sim);
    const json = JSON.parse(JSON.stringify(saved)) as Record<string, unknown>;
    expect(json.chassisProfile).toBe('optic_marksman');

    const parsed = parseSave(json);
    expect(parsed).not.toBeNull();
    expect(parsed?.chassisProfile).toBe('optic_marksman');

    const hydrated = parseSaveWithDefaults(json);
    expect(hydrated?.chassisProfile).toBe('optic_marksman');

    // Restore into a fresh sim and verify active profile + endgame Lv 16 stats
    const restored = makeTestSim(73, parsed ?? undefined);
    expect(getActiveChassisProfile(restored)).toBe('optic_marksman');

    const restoredInv = restored.world.get(Inventory);
    if (!restoredInv) throw new Error('missing restored Inventory');
    const gearOnly = sheet(restoredInv.equipped);
    const endgameMarksman = computeChassisProfileModifiers('optic_marksman', 16);

    expect(restored.p.stats.critPct ?? 0).toBe(
      (gearOnly.critPct ?? 0) + (endgameMarksman.stats.critPct ?? 0),
    );
    expect(restored.p.stats.critDamagePct ?? 0).toBe(
      (gearOnly.critDamagePct ?? 0) + (endgameMarksman.stats.critDamagePct ?? 0),
    );
    expect(restored.p.stats.stillCritPct ?? 0).toBe(
      (gearOnly.stillCritPct ?? 0) + (endgameMarksman.stats.stillCritPct ?? 0),
    );
    expect(restored.p.stats.moveSpeedPct ?? 0).toBe(
      (gearOnly.moveSpeedPct ?? 0) + (endgameMarksman.stats.moveSpeedPct ?? 0),
    );

    // Omitted chassisProfile in legacy v2 save defaults cleanly to vanguard_breacher
    const legacyWithoutProfile = structuredClone(json);
    delete legacyWithoutProfile.chassisProfile;
    const legacyParsed = parseSave(legacyWithoutProfile);
    expect(legacyParsed).not.toBeNull();
    expect(legacyParsed?.chassisProfile).toBeUndefined();
    if (!legacyParsed) throw new Error('expected legacyParsed');
    expect(resolveSaveDefaults(legacyParsed).chassisProfile).toBe('vanguard_breacher');
    expect(parseSaveWithDefaults(legacyWithoutProfile)?.chassisProfile).toBe('vanguard_breacher');

    const restoredLegacy = makeTestSim(73, legacyParsed ?? undefined);
    expect(getActiveChassisProfile(restoredLegacy)).toBe('vanguard_breacher');

    // Invalid chassisProfile value is rejected by SaveSchema
    expect(parseSave({ ...json, chassisProfile: 'unknown_chassis' })).toBeNull();
  });
});
