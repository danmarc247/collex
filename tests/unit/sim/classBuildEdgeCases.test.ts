import { describe, expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import { CHASSIS_PROFILES, setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import {
  deployPrologueZone0,
  refreshStats,
  respawn,
  syncPassivesForLevel,
} from '../../../src/sim/systems/flow';
import {
  assignSkillToSlot,
  createSkillLoadout,
  getSkillLoadout,
  resolveSkillEligibilityFromContext,
  SKILL_DEFS,
  syncGrantedSkills,
} from '../../../src/sim/systems/skills';
import { DODGE } from '../../../src/sim/tuning';
import { Enemy, Health, Player, Run } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  inv,
  invulnerable,
  makeSim,
  must,
  placePlayer,
  player,
  playerRec,
  refSim,
  runState,
  spawn,
} from './helpers';

function setLevel(sim: ReturnType<typeof refSim>, level: number): void {
  const r = runState(sim);
  sim.world.set(Run, { ...r, level });
}

describe('Class/Build Edge-Case Regressions (Collex-c0zf.5a)', () => {
  describe('1. playerStep() preserves Player trait updates from melee strike()', () => {
    test('Optic Marksman Lv 16 critKillCooldownReset survives melee kill in playerStep', () => {
      const sim = refSim(101);
      invulnerable(sim);
      setLevel(sim, 16);
      setActiveChassisProfile(sim, 'optic_marksman');
      equipWeapon(sim, 'baton');
      // Guarantee crit on melee strike.
      sim.p.stats.critPct = 100;

      placePlayer(sim, 12, 12);
      const target = spawn(sim, 'enforcer', 12, 13.2, { level: 1 });
      // Low HP so first melee crit kills immediately.
      target.set(Health, { hp: 1, max: 100 });

      // Put dodge on cooldown.
      const pe = player(sim);
      const P = must(pe.get(Player));
      P.dodgeCooldown = 45;
      P.dodgeCooldownTotal = 45;
      pe.set(Player, P);

      // Swing toward target until strike executes.
      const swingAction = actions({ attack: true, aimX: 12, aimZ: 13.2 });
      const isDead = () => !sim.world.has(target) || (target.get(Health)?.hp ?? 0) <= 0;
      for (let i = 0; i < 20; i++) {
        step(sim, i === 0 ? swingAction : actions({ aimX: 12, aimZ: 13.2 }));
        if (isDead()) break;
      }

      expect(isDead()).toBe(true);
      // Cooldown must have been reset to 0 by critKillCooldownReset (not clobbered back to ~40).
      expect(playerRec(sim).dodgeCooldown).toBe(0);
    });

    test('Arc Technician Lv 6 energyRefundOnAilment survives melee stagger hit in playerStep', () => {
      const sim = refSim(102);
      invulnerable(sim);
      setLevel(sim, 6);
      setActiveChassisProfile(sim, 'arc_technician');
      equipWeapon(sim, 'baton');
      sim.p.stats.critPct = 0;

      placePlayer(sim, 12, 12);
      const target = spawn(sim, 'enforcer', 12, 13.2, { level: 10 });
      target.set(Health, { hp: 5000, max: 5000 });
      // Prime enemy stagger just below threshold so the melee hit triggers stagger.
      const E = must(target.get(Enemy));
      E.stagger = 999;
      target.set(Enemy, E);

      const pe = player(sim);
      const P = must(pe.get(Player));
      P.energy = 30;
      pe.set(Player, P);

      const energyBeforeStrike: number[] = [];
      for (let i = 0; i < 20; i++) {
        const before = playerRec(sim).energy;
        step(
          sim,
          i === 0 ? actions({ attack: true, aimX: 12, aimZ: 13.2 }) : actions({ aimX: 12, aimZ: 13.2 }),
        );
        const after = playerRec(sim).energy;
        energyBeforeStrike.push(after - before);
        if (after - before >= 7) break;
      }

      // Arc Technician Conductive Relay refunds +8 energy on stagger trigger (plus tiny regen).
      expect(Math.max(...energyBeforeStrike)).toBeGreaterThanOrEqual(8);
    });

    test('level-up energy refill during melee kill survives playerStep', () => {
      const sim = refSim(103);
      invulnerable(sim);
      setLevel(sim, 1);
      equipWeapon(sim, 'baton');
      placePlayer(sim, 12, 12);

      // Put XP 1 point below level-up threshold so killing the enemy levels up.
      const r = runState(sim);
      sim.world.set(Run, { ...r, xp: r.xpNext - 1 });

      const target = spawn(sim, 'enforcer', 12, 13.2, { level: 1 });
      target.set(Health, { hp: 1, max: 100 });

      const pe = player(sim);
      const P = must(pe.get(Player));
      P.energy = 10;
      pe.set(Player, P);

      for (let i = 0; i < 20; i++) {
        step(
          sim,
          i === 0 ? actions({ attack: true, aimX: 12, aimZ: 13.2 }) : actions({ aimX: 12, aimZ: 13.2 }),
        );
        if (runState(sim).level >= 2) break;
      }

      expect(runState(sim).level).toBeGreaterThanOrEqual(2);
      // Level-up refills energy to energyMax; must not be clobbered back to ~10.
      expect(playerRec(sim).energy).toBe(playerRec(sim).energyMax);
    });
  });

  describe('2. syncPassivesForLevel() updates chassis profile stats and preserves full HP/energy', () => {
    test('leveling up Lv 5 -> Lv 6 and Lv 15 -> Lv 16 updates sim.p.stats with chassis tier stats', () => {
      const sim = refSim(104);
      setLevel(sim, 5);
      setActiveChassisProfile(sim, 'optic_marksman');
      refreshStats(sim);

      const critAt5 = sim.p.stats.critPct ?? 0;
      const critDmgAt5 = sim.p.stats.critDamagePct ?? 0;

      // Level up 5 -> 6 without changing equipment.
      setLevel(sim, 6);
      syncPassivesForLevel(sim);

      const midStats = CHASSIS_PROFILES.optic_marksman.midPerk.stats;
      expect(sim.p.stats.critPct ?? 0).toBe(critAt5 + (midStats.critPct ?? 0));
      expect(sim.p.stats.critDamagePct ?? 0).toBe(critDmgAt5 + (midStats.critDamagePct ?? 0));

      // Level up 15 -> 16 without changing equipment.
      setLevel(sim, 15);
      syncPassivesForLevel(sim);
      const critAt15 = sim.p.stats.critPct ?? 0;
      const critDmgAt15 = sim.p.stats.critDamagePct ?? 0;

      setLevel(sim, 16);
      syncPassivesForLevel(sim);

      const endStats = CHASSIS_PROFILES.optic_marksman.endgameKeystone.stats;
      expect(sim.p.stats.critPct ?? 0).toBe(critAt15 + (endStats.critPct ?? 0));
      expect(sim.p.stats.critDamagePct ?? 0).toBe(critDmgAt15 + (endStats.critDamagePct ?? 0));
    });

    test('passive retention unlock (Lv 8 -> 9) keeps full-HP player at max HP and does not heal injured player', () => {
      const fullSim = refSim(105);
      setLevel(fullSim, 8);
      refreshStats(fullSim);
      const peFull = player(fullSim);
      const hFullBefore = must(peFull.get(Health));
      peFull.set(Health, { hp: hFullBefore.max, max: hFullBefore.max });

      setLevel(fullSim, 9);
      syncPassivesForLevel(fullSim);
      const hFullAfter = must(peFull.get(Health));
      expect(hFullAfter.max).toBeGreaterThan(hFullBefore.max);
      expect(hFullAfter.hp).toBe(hFullAfter.max);

      const injuredSim = refSim(106);
      setLevel(injuredSim, 8);
      refreshStats(injuredSim);
      const peInj = player(injuredSim);
      const hInjBefore = must(peInj.get(Health));
      peInj.set(Health, { hp: hInjBefore.max - 20, max: hInjBefore.max });

      setLevel(injuredSim, 9);
      syncPassivesForLevel(injuredSim);
      const hInjAfter = must(peInj.get(Health));
      expect(hInjAfter.max).toBeGreaterThan(hInjBefore.max);
      expect(hInjAfter.hp).toBe(hInjBefore.max - 20);
    });

    test('passive caffeine unlock (Lv 12 -> 13) keeps full-energy player at max energy and does not refill spent energy', () => {
      const fullSim = refSim(107);
      setLevel(fullSim, 12);
      refreshStats(fullSim);
      const peFull = player(fullSim);
      const pFullBefore = must(peFull.get(Player));
      pFullBefore.energy = pFullBefore.energyMax;
      peFull.set(Player, pFullBefore);

      setLevel(fullSim, 13);
      syncPassivesForLevel(fullSim);
      const pFullAfter = must(peFull.get(Player));
      expect(pFullAfter.energyMax).toBeGreaterThan(pFullBefore.energyMax);
      expect(pFullAfter.energy).toBe(pFullAfter.energyMax);

      const spentSim = refSim(108);
      setLevel(spentSim, 12);
      refreshStats(spentSim);
      const peSpent = player(spentSim);
      const pSpentBefore = must(peSpent.get(Player));
      pSpentBefore.energy = pSpentBefore.energyMax - 25;
      peSpent.set(Player, pSpentBefore);

      setLevel(spentSim, 13);
      syncPassivesForLevel(spentSim);
      const pSpentAfter = must(peSpent.get(Player));
      expect(pSpentAfter.energyMax).toBeGreaterThan(pSpentBefore.energyMax);
      expect(pSpentAfter.energy).toBe(pSpentBefore.energyMax - 25);
    });
  });

  describe('3. Non-dodge-cancelable skills block dodging and dodge buffering', () => {
    test.each([
      ['rail_overwatch', 'optic_marksman', 6] as const,
      ['rig_overclock', 'vanguard_breacher', 16] as const,
      ['rebar_sweep', 'vanguard_breacher', 6] as const,
    ])('%s blocks dodge initiation and buffering while active', (skillId, profile, level) => {
      const sim = refSim(109);
      invulnerable(sim);
      setLevel(sim, level);
      setActiveChassisProfile(sim, profile);
      refreshStats(sim);
      placePlayer(sim, 12, 12);

      expect(SKILL_DEFS[skillId].dodgeCancelable).toBe(false);
      expect(assignSkillToSlot(sim, 0, skillId)).toBe(true);

      // Cast skill in slot 0.
      step(sim, actions({ skill1: true, aimX: 12, aimZ: 15 }));
      const loadout = getSkillLoadout(sim);
      expect(loadout.activeSlot).toBe(0);
      expect(loadout.slots[0].phase).toBe('windup');

      // Press dodge while non-dodge-cancelable skill is active.
      step(sim, actions({ dodge: true, moveX: 1, aimX: 12, aimZ: 15 }));
      expect(playerRec(sim).state).not.toBe('dodge');
      expect(sim.p.dodgeBufferSteps).toBe(0);
      expect(loadout.activeSlot).toBe(0);
      expect(loadout.slots[0].phase).not.toBe('idle');
    });
  });

  describe('4. Pressing dodge when unable to dodge does not cancel active dodge-cancelable skills', () => {
    test('low energy (< DODGE.cost) prevents dodge from canceling active dodge-cancelable skill', () => {
      const sim = refSim(110);
      invulnerable(sim);
      setLevel(sim, 1);
      setActiveChassisProfile(sim, 'arc_technician');
      refreshStats(sim);
      placePlayer(sim, 12, 12);

      expect(SKILL_DEFS.arc_discharge.dodgeCancelable).toBe(true);
      expect(assignSkillToSlot(sim, 0, 'arc_discharge')).toBe(true);

      // Cast arc_discharge.
      step(sim, actions({ skill1: true, aimX: 12, aimZ: 15 }));
      const loadout = getSkillLoadout(sim);
      expect(loadout.activeSlot).toBe(0);

      // Drain energy below DODGE.cost.
      const pe = player(sim);
      const P = must(pe.get(Player));
      P.energy = DODGE.cost - 5;
      pe.set(Player, P);

      // Press dodge -> cannot dodge, so skill must NOT be canceled!
      step(sim, actions({ dodge: true, moveX: 1 }));
      expect(playerRec(sim).state).not.toBe('dodge');
      expect(loadout.activeSlot).toBe(0);
      expect(loadout.slots[0].phase).not.toBe('idle');
    });

    test('dodgeCooldown > 0 prevents dodge from canceling active dodge-cancelable skill', () => {
      const sim = refSim(111);
      invulnerable(sim);
      setLevel(sim, 1);
      setActiveChassisProfile(sim, 'arc_technician');
      refreshStats(sim);
      placePlayer(sim, 12, 12);

      expect(assignSkillToSlot(sim, 0, 'arc_discharge')).toBe(true);
      step(sim, actions({ skill1: true, aimX: 12, aimZ: 15 }));
      const loadout = getSkillLoadout(sim);
      expect(loadout.activeSlot).toBe(0);

      // Put dodge on cooldown while energy is full.
      const pe = player(sim);
      const P = must(pe.get(Player));
      P.energy = P.energyMax;
      P.dodgeCooldown = 20;
      pe.set(Player, P);

      step(sim, actions({ dodge: true, moveX: 1 }));
      expect(playerRec(sim).state).not.toBe('dodge');
      expect(loadout.activeSlot).toBe(0);
      expect(loadout.slots[0].phase).not.toBe('idle');
    });
  });

  describe('5. syncGrantedSkills & eligibility: chassis priority, no wipe, no cooldown reset exploit', () => {
    test('unequipping an item that also matches a chassis-unlocked skill transitions cleanly to chassis eligibility', () => {
      const equipped = {
        weapon: {
          id: 501,
          name: 'Test Baton',
          grantedSkills: ['pneumatic_breach', 'rig_overclock'] as const,
        },
      };

      // While equipped, item grant provides the skill; once unequipped, chassis Lv 1 still unlocks pneumatic_breach.
      const withItem = resolveSkillEligibilityFromContext('pneumatic_breach', {
        characterLevel: 1,
        chassisProfileId: 'vanguard_breacher',
        equipped,
      });
      expect(withItem.eligible).toBe(true);
      const afterUnequip = resolveSkillEligibilityFromContext('pneumatic_breach', {
        characterLevel: 1,
        chassisProfileId: 'vanguard_breacher',
        equipped: {},
      });
      expect(afterUnequip.eligible).toBe(true);
      expect(afterUnequip.source).toBe('chassis');
      expect(afterUnequip.sourceItemId).toBeNull();
      expect(afterUnequip.sourceSlot).toBeNull();

      // Lv 1 Vanguard Breacher does NOT unlock rig_overclock (Lv 16) -> item grant still makes it eligible.
      const lv1Overclock = resolveSkillEligibilityFromContext('rig_overclock', {
        characterLevel: 1,
        chassisProfileId: 'vanguard_breacher',
        equipped,
      });
      expect(lv1Overclock.eligible).toBe(true);
      expect(lv1Overclock.source).toBe('item');
      expect(lv1Overclock.sourceItemId).toBe(501);
    });

    test('swapping to another item granting the same skill preserves charges, cooldownSteps, and rechargeSteps', () => {
      const loadout = createSkillLoadout();
      syncGrantedSkills(loadout, {
        weapon: { id: 601, grantedSkills: ['arc_discharge'] },
      });
      expect(loadout.slots[0].skillId).toBe('arc_discharge');
      expect(loadout.slots[0].sourceItemId).toBe(601);

      // Simulate skill on cooldown with 0 charges.
      loadout.slots[0].charges = 0;
      loadout.slots[0].cooldownSteps = 140;
      loadout.slots[0].rechargeSteps = 140;

      // Swap weapon to another weapon (id 602) that also grants arc_discharge.
      syncGrantedSkills(loadout, {
        weapon: { id: 602, grantedSkills: ['arc_discharge'] },
      });

      expect(loadout.slots[0].skillId).toBe('arc_discharge');
      expect(loadout.slots[0].sourceItemId).toBe(602);
      expect(loadout.slots[0].sourceSlot).toBe('weapon');
      expect(loadout.slots[0].charges).toBe(0);
      expect(loadout.slots[0].cooldownSteps).toBe(140);
      expect(loadout.slots[0].rechargeSteps).toBe(140);
    });

    test('unequipping an item granting a chassis-unlocked skill re-tags slot to chassis instead of wiping it', () => {
      const sim = refSim(112);
      setLevel(sim, 6);
      setActiveChassisProfile(sim, 'vanguard_breacher');
      refreshStats(sim);

      const loadout = getSkillLoadout(sim);
      // Bind rebar_sweep as if granted by weapon 701.
      loadout.slots[0] = {
        skillId: 'rebar_sweep',
        sourceItemId: 701,
        sourceSlot: 'weapon',
        charges: 0,
        maxCharges: 1,
        cooldownSteps: 120,
        rechargeSteps: 120,
        phase: 'idle',
        phaseSteps: 0,
        channeling: false,
      };

      // Unequip weapon (no gear grants rebar_sweep), refreshStats calls syncGrantedSkills.
      inv(sim).equipped.weapon = null;
      refreshStats(sim);

      // Vanguard Breacher Lv 6 unlocks rebar_sweep -> slot must survive, re-tagged as chassis, keeping cooldown.
      expect(loadout.slots[0].skillId).toBe('rebar_sweep');
      expect(loadout.slots[0].sourceItemId).toBeNull();
      expect(loadout.slots[0].sourceSlot).toBeNull();
      expect(loadout.slots[0].charges).toBe(0);
      expect(loadout.slots[0].cooldownSteps).toBe(120);
      expect(loadout.slots[0].rechargeSteps).toBe(120);
    });
  });

  describe('6. Prologue respawn clears active player ailments', () => {
    test('Burn, Poison, and Shock are cleared on prologue death respawn', () => {
      const sim = makeSim({ seed: 113, scene: 'hub', skipPrologue: false });
      deployPrologueZone0(sim, 113);
      step(sim, actions());
      expect(sim.prologue).toBeDefined();
      expect(sim.prologue?.prologueCompleted).toBe(false);

      // Inflict all three ailments on the player.
      applyAilmentBuildup(sim, 'burn', 200);
      applyAilmentBuildup(sim, 'poison', 200);
      applyAilmentBuildup(sim, 'shock', 200);
      const before = getAilmentState(sim);
      expect(before.burn.active).toBe(true);
      expect(before.poison.active).toBe(true);
      expect(before.shock.active).toBe(true);

      // Mark player dead and respawn in prologue.
      const r = runState(sim);
      sim.world.set(Run, { ...r, flow: 'dead' });
      const pe = player(sim);
      pe.set(Health, { hp: 0, max: must(pe.get(Health)).max });

      expect(respawn(sim)).toBe(true);

      const after = getAilmentState(sim);
      expect(after.burn.active).toBe(false);
      expect(after.poison.active).toBe(false);
      expect(after.shock.active).toBe(false);
    });
  });
});
