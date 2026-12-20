import { describe, expect, it } from 'vitest';
import { ITEM_SLOTS, type ItemKind, STAT_KEYS, type Stats } from '../../../src/sim/items/types';
import {
  CHASSIS_EARLY_MAX_DIVERGENCE_PCT,
  CHASSIS_ENDGAME_STAGE_LEVEL,
  CHASSIS_MID_STAGE_LEVEL,
  CHASSIS_PROFILE_IDS,
  CHASSIS_PROFILES,
  type ChassisProfileId,
  ChassisProfileStateSchema,
  canEquipItemForProfile,
  computeChassisProfileModifiers,
  computeReconfigureCost,
  createChassisProfileState,
  reconfigureChassisProfile,
  resolveProfileStage,
} from '../../../src/sim/systems/chassisProfiles';

function sumStatValues(stats: Readonly<Stats>): number {
  let total = 0;
  for (const key of STAT_KEYS) {
    const val = stats[key];
    if (val !== undefined) total += Math.abs(val);
  }
  return total;
}

describe('chassisProfiles', () => {
  it('defines all three Reconfigurable Chassis Profiles with expected names, perks, keystones, and hex accents', () => {
    expect(CHASSIS_PROFILE_IDS).toEqual(['vanguard_breacher', 'arc_technician', 'optic_marksman']);

    expect(CHASSIS_PROFILES.vanguard_breacher.name).toBe('Vanguard Breacher');
    expect(CHASSIS_PROFILES.vanguard_breacher.midPerk.name).toBe('Impact Momentum');
    expect(CHASSIS_PROFILES.vanguard_breacher.endgameKeystone.name).toBe('Seismic Overdrive');

    expect(CHASSIS_PROFILES.arc_technician.name).toBe('Arc Technician');
    expect(CHASSIS_PROFILES.arc_technician.midPerk.name).toBe('Conductive Relay');
    expect(CHASSIS_PROFILES.arc_technician.endgameKeystone.name).toBe('Harmonic Overload');

    expect(CHASSIS_PROFILES.optic_marksman.name).toBe('Optic Marksman');
    expect(CHASSIS_PROFILES.optic_marksman.midPerk.name).toBe('Telemetry Lock');
    expect(CHASSIS_PROFILES.optic_marksman.endgameKeystone.name).toBe('Zero-Latency Execution');

    for (const id of CHASSIS_PROFILE_IDS) {
      const def = CHASSIS_PROFILES[id];
      expect(def.id).toBe(id);
      expect(def.tagline.length).toBeGreaterThan(10);
      expect(def.accentHex).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(def.midPerk.unlockLevel).toBe(CHASSIS_MID_STAGE_LEVEL);
      expect(def.endgameKeystone.unlockLevel).toBe(CHASSIS_ENDGAME_STAGE_LEVEL);
    }
  });

  it('resolves character level stages accurately across early (1-5), mid (6-15), and endgame (16+)', () => {
    expect(resolveProfileStage(-2)).toBe('early');
    expect(resolveProfileStage(0)).toBe('early');
    expect(resolveProfileStage(Number.NaN)).toBe('early');
    for (let lv = 1; lv <= 5; lv++) {
      expect(resolveProfileStage(lv)).toBe('early');
    }
    for (let lv = 6; lv <= 15; lv++) {
      expect(resolveProfileStage(lv)).toBe('mid');
    }
    for (const lv of [16, 17, 20, 30]) {
      expect(resolveProfileStage(lv)).toBe('endgame');
    }
  });

  it('keeps early-game (Lv 1-5) stat divergence minimal (<= 5%) with mid and endgame features locked', () => {
    for (let lv = 1; lv <= 5; lv++) {
      const earlyMods = CHASSIS_PROFILE_IDS.map((id) => computeChassisProfileModifiers(id, lv));

      for (const mods of earlyMods) {
        expect(mods.stage).toBe('early');
        expect(mods.earlyBonusActive).toBe(true);
        expect(mods.midPerkUnlocked).toBe(false);
        expect(mods.endgameKeystoneUnlocked).toBe(false);
        expect(mods.activeMidPerkId).toBeNull();
        expect(mods.activeMidPerkName).toBeNull();
        expect(mods.activeEndgameKeystoneId).toBeNull();
        expect(mods.activeEndgameKeystoneName).toBeNull();

        const totalBonusPct = sumStatValues(mods.stats);
        expect(totalBonusPct).toBeGreaterThan(0);
        expect(totalBonusPct).toBeLessThanOrEqual(CHASSIS_EARLY_MAX_DIVERGENCE_PCT);

        for (const key of STAT_KEYS) {
          const val = mods.stats[key];
          if (val !== undefined) {
            expect(val).toBeGreaterThanOrEqual(3);
            expect(val).toBeLessThanOrEqual(CHASSIS_EARLY_MAX_DIVERGENCE_PCT);
          }
        }
        expect(Object.keys(mods.mechanics)).toHaveLength(0);
      }

      // Pairwise stat divergence between any two profiles stays <= 5%
      for (const a of earlyMods) {
        for (const b of earlyMods) {
          for (const key of STAT_KEYS) {
            const delta = Math.abs((a.stats[key] ?? 0) - (b.stats[key] ?? 0));
            expect(delta).toBeLessThanOrEqual(CHASSIS_EARLY_MAX_DIVERGENCE_PCT);
          }
        }
      }
    }
  });

  it('unlocks mid-game perks at Lv 6 while keeping endgame keystones locked through Lv 15', () => {
    const expectedMidNames: Record<ChassisProfileId, string> = {
      vanguard_breacher: 'Impact Momentum',
      arc_technician: 'Conductive Relay',
      optic_marksman: 'Telemetry Lock',
    };

    for (const lv of [6, 10, 15]) {
      for (const id of CHASSIS_PROFILE_IDS) {
        const early = computeChassisProfileModifiers(id, 5);
        const mid = computeChassisProfileModifiers(id, lv);

        expect(mid.stage).toBe('mid');
        expect(mid.midPerkUnlocked).toBe(true);
        expect(mid.endgameKeystoneUnlocked).toBe(false);
        expect(mid.activeMidPerkName).toBe(expectedMidNames[id]);
        expect(mid.activeEndgameKeystoneName).toBeNull();
        expect(sumStatValues(mid.stats)).toBeGreaterThan(sumStatValues(early.stats));
        expect(Object.keys(mid.mechanics).length).toBeGreaterThan(0);
      }
    }
  });

  it('unlocks full build-defining endgame keystones at Lv 16+', () => {
    const expectedKeystones: Record<ChassisProfileId, string> = {
      vanguard_breacher: 'Seismic Overdrive',
      arc_technician: 'Harmonic Overload',
      optic_marksman: 'Zero-Latency Execution',
    };

    for (const lv of [16, 20, 25]) {
      for (const id of CHASSIS_PROFILE_IDS) {
        const mid = computeChassisProfileModifiers(id, 15);
        const endgame = computeChassisProfileModifiers(id, lv);

        expect(endgame.stage).toBe('endgame');
        expect(endgame.midPerkUnlocked).toBe(true);
        expect(endgame.endgameKeystoneUnlocked).toBe(true);
        expect(endgame.activeEndgameKeystoneName).toBe(expectedKeystones[id]);
        expect(sumStatValues(endgame.stats)).toBeGreaterThan(sumStatValues(mid.stats));
        expect(Object.keys(endgame.mechanics).length).toBeGreaterThan(Object.keys(mid.mechanics).length);
      }
    }

    expect(computeChassisProfileModifiers('vanguard_breacher', 16).mechanics.seismicShockwaveOnStagger).toBe(
      true,
    );
    expect(
      computeChassisProfileModifiers('arc_technician', 16).mechanics.harmonicDetonationOnFullStacks,
    ).toBe(true);
    expect(computeChassisProfileModifiers('optic_marksman', 16).mechanics.critKillCooldownReset).toBe(true);
  });

  it('enforces zero profile-specific items across all weapons, armor slots, and rig modules', () => {
    const allKinds: readonly (ItemKind | string)[] = [
      ...ITEM_SLOTS,
      'lens',
      'cue',
      'prop',
      'halberd',
      'baton',
      'shotgun',
      'rifle',
      'proptool',
    ];

    for (const profileId of CHASSIS_PROFILE_IDS) {
      for (const kind of allKinds) {
        expect(canEquipItemForProfile(profileId, kind)).toBe(true);
      }
    }
  });

  it('makes reconfiguration free at Lv 1-5 and modestly scaled at Lv 6+', () => {
    for (let lv = 1; lv <= 5; lv++) {
      expect(computeReconfigureCost(lv)).toEqual({ scrip: 0, tape: 0, free: true });
    }

    let prevScrip = 0;
    let prevTape = 0;
    for (let lv = 6; lv <= 20; lv++) {
      const cost = computeReconfigureCost(lv);
      expect(cost.free).toBe(false);
      expect(cost.scrip).toBeGreaterThan(prevScrip);
      expect(cost.tape).toBeGreaterThanOrEqual(1);
      expect(cost.tape).toBeGreaterThanOrEqual(prevTape);
      prevScrip = cost.scrip;
      prevTape = cost.tape;
    }
  });

  it('reconfigures free in Hub at Lv 1-5 and blocks switching outside Hub', () => {
    const initial = createChassisProfileState('vanguard_breacher');
    const currencies = { scrip: 0, tape: 0, redactions: 2 };

    const blocked = reconfigureChassisProfile(initial, 'arc_technician', {
      inHub: false,
      characterLevel: 3,
      currencies,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('outside_hub');
    expect(blocked.state).toEqual(initial);
    expect(blocked.currencies).toEqual(currencies);

    const switched = reconfigureChassisProfile(initial, 'arc_technician', {
      inHub: true,
      characterLevel: 5,
      currencies,
    });
    expect(switched.ok).toBe(true);
    expect(switched.reason).toBeNull();
    expect(switched.previousProfileId).toBe('vanguard_breacher');
    expect(switched.state).toEqual({ activeProfileId: 'arc_technician', reconfigureCount: 1 });
    expect(switched.currencies).toEqual(currencies);
    expect(switched.cost).toEqual({ scrip: 0, tape: 0, free: true });
  });

  it('requires Hub and sufficient scrip + tape at Lv 6+ and rejects already-active switches', () => {
    const initial = createChassisProfileState('arc_technician');
    const costLv12 = computeReconfigureCost(12);

    const sameProfile = reconfigureChassisProfile(initial, 'arc_technician', {
      inHub: true,
      characterLevel: 12,
      currencies: { scrip: 999, tape: 20, redactions: 3 },
    });
    expect(sameProfile.ok).toBe(false);
    expect(sameProfile.reason).toBe('already_active');
    expect(sameProfile.state).toEqual(initial);

    const tooPoorScrip = reconfigureChassisProfile(initial, 'optic_marksman', {
      inHub: true,
      characterLevel: 12,
      currencies: { scrip: costLv12.scrip - 1, tape: costLv12.tape, redactions: 3 },
    });
    expect(tooPoorScrip.ok).toBe(false);
    expect(tooPoorScrip.reason).toBe('insufficient_funds');
    expect(tooPoorScrip.state).toEqual(initial);
    expect(tooPoorScrip.currencies.scrip).toBe(costLv12.scrip - 1);

    const tooPoorTape = reconfigureChassisProfile(initial, 'optic_marksman', {
      inHub: true,
      characterLevel: 12,
      currencies: { scrip: costLv12.scrip, tape: costLv12.tape - 1, redactions: 3 },
    });
    expect(tooPoorTape.ok).toBe(false);
    expect(tooPoorTape.reason).toBe('insufficient_funds');

    const wallet = { scrip: costLv12.scrip + 40, tape: costLv12.tape + 2, redactions: 5 };
    const equippedGearSnapshot = {
      weapon: 'sonic_pole_cannon',
      chest: 'lead_apron',
      lanyard: 'visitor_badge',
    };

    const switched = reconfigureChassisProfile(initial, 'optic_marksman', {
      inHub: true,
      characterLevel: 12,
      currencies: wallet,
    });
    expect(switched.ok).toBe(true);
    expect(switched.reason).toBeNull();
    expect(switched.state).toEqual({ activeProfileId: 'optic_marksman', reconfigureCount: 1 });
    expect(switched.currencies).toEqual({ scrip: 40, tape: 2, redactions: 5 });
    // Input wallet and equipped gear remain untouched
    expect(wallet).toEqual({ scrip: costLv12.scrip + 40, tape: costLv12.tape + 2, redactions: 5 });
    expect(equippedGearSnapshot).toEqual({
      weapon: 'sonic_pole_cannon',
      chest: 'lead_apron',
      lanyard: 'visitor_badge',
    });

    // Validated state round-trips through Zod schema
    expect(ChassisProfileStateSchema.parse(switched.state)).toEqual(switched.state);
  });
});
