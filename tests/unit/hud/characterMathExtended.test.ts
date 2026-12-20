import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  buildCombatProfileViewModel,
  type CombatProfileInput,
  type Equipped,
  type GrantedSkillBadge,
  resolveGrantedSkillPreview,
} from '../../../src/game/hud/character/characterMath';
import type { Item, ItemSlot } from '../../../src/sim/items/types';
import { createAilmentState } from '../../../src/sim/systems/ailments';
import { ACTIVE_SKILL_CATALOG } from '../../../src/sim/systems/skillCatalog';
import {
  assignSkill,
  createSkillLoadout,
  SKILL_DEFS,
  syncGrantedSkills,
} from '../../../src/sim/systems/skills';
import {
  createPassiveSkillsState,
  PASSIVE_DEFS,
  SURVIVAL_PASSIVE_IDS,
} from '../../../src/sim/systems/survivalPassives';
import { DODGE, PLAYER, WEAPONS } from '../../../src/sim/tuning';

type ExtendedItem = Item & {
  grantedSkill?: GrantedSkillBadge | null;
};

function makeItem(id: number, over: Partial<ExtendedItem> = {}): ExtendedItem {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Item ${id}`,
    tier: 3,
    level: 5,
    weaponClass: 'halberd',
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 10,
    ...over,
  };
}

function emptyEquipped(): Record<ItemSlot, Item | null> {
  return {
    weapon: null,
    head: null,
    chest: null,
    gloves: null,
    boots: null,
    lanyard: null,
  };
}

describe('characterMath extended purity & baseline', () => {
  test('characterMath.ts contains zero three or DOM references', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/game/hud/character/characterMath.ts'), 'utf8');
    expect(src).not.toMatch(/from\s+['"]three/);
    expect(src).not.toMatch(/\b(window|document|HTMLElement|localStorage)\b/);
  });

  test('buildCombatProfileViewModel is deterministic and never mutates inputs', () => {
    const equipped: Equipped = {
      ...emptyEquipped(),
      weapon: makeItem(1, {
        stats: { damage: 20, critPct: 8 },
        grantedSkills: ['arc_discharge'],
      }),
      chest: makeItem(2, {
        kind: 'chest',
        weaponClass: null,
        tier: 5,
        stats: { armor: 40, retention: 25 },
        sockets: {
          lens: makeItem(3, {
            kind: 'lens',
            weaponClass: null,
            effects: ['industrial_cyan'],
            grantedSkills: ['cryo_vent'],
          }),
          cue: null,
        },
      }),
    };
    const passives = createPassiveSkillsState({ kinetic_siphon: true });
    passives.capacitorShield = 18;
    const ailments = createAilmentState();
    ailments.burn.active = true;
    ailments.burn.stacks = 2;
    ailments.burn.remainingSteps = 120;

    const input: CombatProfileInput = {
      equipped,
      character: { level: 9, xp: 50, xpNext: 300, weaponClass: 'halberd', hasWeapon: true },
      streak: 4,
      passives,
      ailments,
    };
    const snapshotBefore = JSON.stringify({ equipped, passives, ailments });

    const a = buildCombatProfileViewModel(input);
    const b = buildCombatProfileViewModel(input);

    expect(a).toEqual(b);
    expect(JSON.stringify({ equipped, passives, ailments })).toBe(snapshotBefore);
  });

  test('default empty input produces valid baseline profile', () => {
    const vm = buildCombatProfileViewModel();
    expect(vm.character.level).toBe(1);
    expect(vm.character.hasWeapon).toBe(false);
    expect(vm.survival.hpMax).toBe(PLAYER.baseHp);
    expect(vm.survival.armor).toBe(0);
    expect(vm.survival.armorMitigationPct).toBe(0);
    expect(vm.survival.ehp).toBe(PLAYER.baseHp);
    expect(vm.mobility.moveSpeedMps).toBeCloseTo(PLAYER.speed, 9);
    expect(vm.mobility.dodgeDistanceM).toBeCloseTo(DODGE.distance, 9);
    expect(vm.mobility.dodgeCooldownSteps).toBe(DODGE.steps + DODGE.cooldown);
    expect(vm.grantedSkills).toHaveLength(4);
    expect(vm.grantedSkills.every((s) => s.empty && s.skillId === null && s.name === 'EMPTY')).toBe(true);
    expect(vm.survivalPassives.items).toHaveLength(SURVIVAL_PASSIVE_IDS.length);
  });
});

describe('Offense telemetry (DPS, Hit, Crit, Attack Speed)', () => {
  test('matches waterfall hit/expected values and computes DPS from weapon combo cycle', () => {
    const vm = buildCombatProfileViewModel({
      stats: { damage: 24, damagePct: 25, critPct: 8, critDamagePct: 25, attackSpeedPct: 0 },
      weaponBaseDamage: 20,
      character: { level: 11, weaponClass: 'halberd', hasWeapon: true },
    });

    expect(vm.offense.baseHit).toBeCloseTo(54.0, 9);
    expect(vm.offense.expectedHit).toBeCloseTo(64.8, 9);
    expect(vm.offense.critChancePct).toBeCloseTo(20, 9);
    expect(vm.offense.critMult).toBeCloseTo(2.0, 9);

    const W = WEAPONS.halberd;
    const expectedCycleSteps =
      W.windup[0] +
      W.active[0] +
      W.recover[0] +
      (W.windup[1] + W.active[1] + W.recover[1]) +
      (W.windup[2] + W.active[2] + W.recover[2]);
    expect(vm.offense.comboCycleSteps).toBe(expectedCycleSteps);
    expect(vm.offense.attacksPerSec).toBeCloseTo(180 / expectedCycleSteps, 9);
    expect(vm.offense.dps).toBeCloseTo(vm.offense.expectedHit * vm.offense.attacksPerSec, 9);
    expect(vm.offense.comboHits[2]).toBeCloseTo(vm.offense.expectedHit * W.mult[2], 9);
  });

  test('streak attack speed caps at 36% and safely clamps extreme negative attackSpeedPct', () => {
    const highStreak = buildCombatProfileViewModel({
      stats: { damage: 15, attackSpeedPct: 10 },
      character: { level: 1, weaponClass: 'baton', hasWeapon: true },
      streak: 50,
    });
    expect(highStreak.offense.streakAttackSpeedPct).toBe(36);
    expect(highStreak.offense.effectiveAttackSpeedPct).toBe(46);

    const slow = buildCombatProfileViewModel({
      stats: { damage: 15, attackSpeedPct: -200 },
      character: { level: 1, weaponClass: 'halberd', hasWeapon: true },
    });
    expect(Number.isFinite(slow.offense.dps)).toBe(true);
    expect(slow.offense.attackSpeedScalePct).toBe(10);
    expect(slow.offense.attacksPerSec).toBeGreaterThan(0);
  });
});

describe('Survival telemetry (EHP, Armor, Shield, Resistances)', () => {
  test('computes EHP = HP / (1 - Mitigation) and armor mitigation from PLAYER.armorScale', () => {
    const vm = buildCombatProfileViewModel({
      stats: { armor: 100, retention: 40, caffeine: 25 },
      character: { level: 6 },
    });
    expect(vm.survival.hpMax).toBe(200);
    expect(vm.survival.armor).toBe(100);
    expect(vm.survival.armorMitigation).toBeCloseTo(0.5, 9);
    expect(vm.survival.armorMitigationPct).toBeCloseTo(50, 9);
    expect(vm.survival.ehp).toBeCloseTo(400, 9);
    expect(vm.survival.energyMax).toBe(PLAYER.baseEnergy + 25);
  });

  test('folds active Reactive Carapace armor/DR and Capacitor/Over-Shield into effectiveEhp', () => {
    const passives = createPassiveSkillsState({
      reactive_carapace: true,
      kinetic_siphon: true,
      reinforced_bulkhead: true,
    });
    passives.carapaceStacks = 5;
    passives.capacitorShield = 40;
    passives.capacitorShieldMax = 80;
    passives.overShield = 20;
    passives.overShieldMax = 60;

    const vm = buildCombatProfileViewModel({
      stats: { armor: 60 },
      character: { level: 1 },
      passives,
    });

    expect(vm.survival.baseArmor).toBe(60);
    expect(vm.survival.bonusArmor).toBe(5 * PASSIVE_DEFS.reactive_carapace.armorPerStack);
    expect(vm.survival.armor).toBe(100);
    expect(vm.survival.armorMitigationPct).toBeCloseTo(50, 9);
    expect(vm.survival.passiveDrPct).toBeCloseTo(35, 9);
    expect(vm.survival.totalShield).toBe(60);
    expect(vm.survival.totalShieldMax).toBe(140);
    expect(vm.survival.ehp).toBeCloseTo(200, 9);
    // (100 + 60) / (0.5 * 0.65) = 160 / 0.325
    expect(vm.survival.effectiveEhp).toBeCloseTo(160 / 0.325, 6);
  });

  test('computes Burn, Poison, and Shock resistances respecting AILMENT_RESIST_BOUNDS', () => {
    const equipped: Equipped = {
      ...emptyEquipped(),
      chest: makeItem(10, {
        kind: 'chest',
        weaponClass: null,
        stats: { resistBurnPct: 40 } as Item['stats'],
      }),
    };

    const vm = buildCombatProfileViewModel({
      equipped,
      resistances: { poison: 200, shock: -100 },
    });

    expect(vm.survival.resistances.burn.rawPct).toBe(40);
    expect(vm.survival.resistances.burn.buildupMult).toBeCloseTo(0.6, 9);
    expect(vm.survival.resistances.burn.effectivePct).toBeCloseTo(40, 9);

    // Clamped at minMult 0.10 => 90% effective cap
    expect(vm.survival.resistances.poison.rawPct).toBe(200);
    expect(vm.survival.resistances.poison.buildupMult).toBeCloseTo(0.1, 9);
    expect(vm.survival.resistances.poison.effectivePct).toBeCloseTo(90, 9);

    // Clamped at maxMult 1.50 => -50% effective floor
    expect(vm.survival.resistances.shock.rawPct).toBe(-100);
    expect(vm.survival.resistances.shock.buildupMult).toBeCloseTo(1.5, 9);
    expect(vm.survival.resistances.shock.effectivePct).toBeCloseTo(-50, 9);
  });
});

describe('Mobility telemetry (Move Speed, Dodge Distance, Dodge Cooldown)', () => {
  test('scales move speed, dodge distance, and dodge cooldown with CDR cap', () => {
    const passives = createPassiveSkillsState({ adrenaline_surge: true });
    passives.adrenalineActive = true;

    const vm = buildCombatProfileViewModel({
      stats: { moveSpeedPct: 20, dodgeDistancePct: 25, cooldownPct: 50 },
      passives,
    });

    expect(vm.mobility.moveSpeedMps).toBeCloseTo(PLAYER.speed * 1.2 * 1.25, 9);
    expect(vm.mobility.dodgeDistanceM).toBeCloseTo(DODGE.distance * 1.25, 9);
    expect(vm.mobility.dodgeRecoverySteps).toBe(Math.round(DODGE.cooldown * 0.5));
    expect(vm.mobility.dodgeCooldownSteps).toBe(DODGE.steps + Math.round(DODGE.cooldown * 0.5));
    expect(vm.mobility.dodgeCooldownSec).toBeCloseTo(vm.mobility.dodgeCooldownSteps / 60, 9);

    const cappedCdr = buildCombatProfileViewModel({ stats: { cooldownPct: 95 } });
    expect(cappedCdr.mobility.dodgeRecoverySteps).toBe(Math.round(DODGE.cooldown * 0.2));
  });
});

describe('Active Survival Passives & Ailment Mastery', () => {
  test('unlocks level-milestone and item/rig passives and formats runtime states', () => {
    const equipped: Equipped = {
      ...emptyEquipped(),
      chest: makeItem(50, {
        kind: 'chest',
        weaponClass: null,
        sockets: {
          lens: makeItem(51, {
            kind: 'lens',
            weaponClass: null,
            base: 'passive:emergency_capacitor',
          }),
          cue: null,
        },
      }),
    };
    const vm = buildCombatProfileViewModel({
      equipped,
      character: { level: 9 },
    });

    const byId = new Map(vm.survivalPassives.items.map((p) => [p.id, p]));
    expect(byId.get('reinforced_bulkhead')?.unlocked).toBe(true);
    expect(byId.get('kinetic_siphon')?.unlocked).toBe(true);
    expect(byId.get('reactive_carapace')?.unlocked).toBe(true);
    expect(byId.get('thermal_grounding')?.unlocked).toBe(true);
    expect(byId.get('emergency_capacitor')?.unlocked).toBe(true);
    expect(byId.get('emergency_capacitor')?.sources).toContain('rig');
    expect(byId.get('auto_stim_injector')?.unlocked).toBe(false);
    expect(byId.get('auto_stim_injector')?.statusText).toBe('LOCKED (LV 15)');
    expect(vm.survivalPassives.unlockedCount).toBe(5);
  });

  test('summarizes active ailments, Thermal Grounding, and paint/weapon synergies', () => {
    const ailments = createAilmentState();
    ailments.shock.active = true;
    ailments.shock.stacks = 2;
    ailments.shock.remainingSteps = 180;
    ailments.poison.active = true;
    ailments.poison.stacks = 1;
    ailments.poison.remainingSteps = 90;

    const passives = createPassiveSkillsState({ thermal_grounding: true });
    const equipped: Equipped = {
      ...emptyEquipped(),
      weapon: makeItem(70, { weaponClass: 'baton' }),
      chest: makeItem(71, {
        kind: 'chest',
        weaponClass: null,
        tier: 5,
        sockets: {
          lens: makeItem(72, { kind: 'lens', weaponClass: null, effects: ['industrial_cyan'] }),
          cue: makeItem(73, { kind: 'cue', weaponClass: null, effects: ['missed_mark'] }),
        },
      }),
    };

    const vm = buildCombatProfileViewModel({
      equipped,
      character: { level: 10, weaponClass: 'baton', hasWeapon: true },
      ailments,
      passives,
      resistances: { burn: 50 },
    });

    expect(vm.ailmentMastery.activeCount).toBe(2);
    expect(vm.ailmentMastery.dominantAilment).toBe('shock');
    expect(vm.ailmentMastery.incomingDamageMult).toBeCloseTo(1.4, 9);
    expect(vm.ailmentMastery.healMult).toBeCloseTo(0.6, 9);
    expect(vm.ailmentMastery.thermalGroundingActive).toBe(true);
    expect(vm.ailmentMastery.ailments.burn.buildupMult).toBeCloseTo(0.5 * 0.7, 9);
    expect(vm.ailmentMastery.ailments.burn.dotMult).toBeCloseTo(0.75, 9);
    expect(vm.ailmentMastery.synergies.map((s) => s.id)).toEqual([
      'thermal_grounding',
      'static_debt',
      'industrial_cyan',
      'missed_mark',
    ]);
  });
});

describe('Hover/focus formula strings', () => {
  test('provides clear simulation equations and live expanded terms for every stat', () => {
    const vm = buildCombatProfileViewModel({
      stats: { damage: 24, damagePct: 25, critPct: 8, armor: 100, retention: 20 },
      character: { level: 5, weaponClass: 'halberd', hasWeapon: true },
      resistances: { burn: 30 },
    });

    expect(vm.formulas.ehp.equation).toBe('EHP = HP / (1 - Mitigation)');
    expect(vm.formulas.ehp.expanded).toContain('168 / (1 - 50.0%) = 336');
    expect(vm.formulas.expectedHit.equation).toContain('Expected Hit = Hit');
    expect(vm.formulas.dps.equation).toBe('DPS = Expected Hit × Attacks/s');
    expect(vm.formulas.armorMitigation.equation).toBe('Mitigation = Armor / (100 + Armor)');
    expect(vm.formulas.moveSpeed.equation).toContain('Move Speed = 7.8 m/s');
    expect(vm.formulas.dodgeCooldown.equation).toContain('Dodge CD =');
    expect(vm.formulas.resistBurn.expanded).toContain('30.0%');
  });
});

describe('1-2-3-4 Granted Skill Preview resolution', () => {
  test('resolves equipped items and Lens/Cue sockets in slot order, deduplicating and capping at 4', () => {
    const equipped: Equipped = {
      ...emptyEquipped(),
      weapon: makeItem(10, {
        name: 'Arc Pole',
        grantedSkills: ['rebar_sweep'],
      }),
      chest: makeItem(11, {
        kind: 'chest',
        weaponClass: null,
        tier: 5,
        name: 'Apex Rig',
        grantedSkills: ['rig_overclock'],
        sockets: {
          lens: makeItem(21, {
            kind: 'lens',
            weaponClass: null,
            name: 'Cryo Lens',
            grantedSkills: ['cryo_vent'],
          }),
          cue: makeItem(22, {
            kind: 'cue',
            weaponClass: null,
            name: 'Telemetry Cue',
            grantedSkills: ['telemetry_ping', 'rebar_sweep'],
          }),
        },
      }),
      boots: makeItem(12, {
        kind: 'boots',
        weaponClass: null,
        name: 'Overflow Boots',
        grantedSkills: ['hydraulic_surge'],
      }),
    };

    const slots = resolveGrantedSkillPreview(equipped, { cooldownPct: 20, baseHit: 40 });
    expect(slots.map((s) => s.slot)).toEqual([1, 2, 3, 4]);
    expect(slots.map((s) => s.skillId)).toEqual([
      'rebar_sweep',
      'rig_overclock',
      'cryo_vent',
      'telemetry_ping',
    ]);
    expect(slots[0].sourceItemName).toBe('Arc Pole');
    expect(slots[2].sourceSlot).toBe('lens');
    expect(slots[2].sourceItemName).toBe('Cryo Lens');
    expect(slots[3].sourceSlot).toBe('cue');
    expect(slots[0].cooldownSteps).toBe(Math.round(SKILL_DEFS.rebar_sweep.cooldownSteps * 0.8));
    expect(slots[0].estimatedDamage).toBeCloseTo(40 * SKILL_DEFS.rebar_sweep.damageMult, 9);
  });

  test('supports explicit grantedSkill slot bindings and catalog/fallback skills', () => {
    const equipped: Record<ItemSlot, ExtendedItem | null> = {
      ...emptyEquipped(),
      lanyard: makeItem(30, {
        kind: 'lanyard',
        weaponClass: null,
        name: 'Blackout Tag',
        grantedSkill: {
          slot: 3,
          id: 'gravity_well_sink',
          name: 'Gravity Well Sink',
          tag: 'CONTROL',
          summary: 'Pull hostiles inward.',
        },
      }),
      weapon: makeItem(31, {
        name: 'Baton',
        grantedSkills: ['arc_discharge'],
      }),
      head: makeItem(32, {
        kind: 'head',
        weaponClass: null,
        name: 'Custom Visor',
        grantedSkills: ['custom_pulse'],
      }),
    };

    const slots = resolveGrantedSkillPreview(equipped, { baseHit: 20 });
    expect(slots[0].skillId).toBe('arc_discharge');
    expect(slots[1].skillId).toBe('custom_pulse');
    expect(slots[1].name).toBe('Custom Pulse');
    expect(slots[1].tag).toBe('SKILL');
    expect(slots[2].skillId).toBe('gravity_well_sink');
    expect(slots[2].tag).toBe('CONTROL');
    expect(slots[2].energyCost).toBe(ACTIVE_SKILL_CATALOG.gravity_well_sink.energyCost);
    expect(slots[3].empty).toBe(true);
  });

  test('respects live SkillLoadoutState slot arrangement and remaining cooldowns/charges', () => {
    const equipped: Equipped = {
      ...emptyEquipped(),
      weapon: makeItem(101, { name: 'Rebar', grantedSkills: ['rebar_sweep'] }),
      gloves: makeItem(102, {
        kind: 'gloves',
        weaponClass: null,
        name: 'Sparks',
        grantedSkills: ['arc_discharge'],
      }),
    };
    const loadout = createSkillLoadout();
    syncGrantedSkills(loadout, equipped as Parameters<typeof syncGrantedSkills>[1]);
    // Swap slot 0 and 1, or assign into slot 3
    assignSkill(loadout, 3, 'arc_discharge', { sourceItemId: 102, sourceSlot: 'gloves' });
    loadout.slots[3].charges = 0;
    loadout.slots[3].cooldownSteps = 90;

    const vm = buildCombatProfileViewModel({
      equipped,
      skillLoadout: loadout,
    });

    expect(vm.grantedSkills[0].skillId).toBe('rebar_sweep');
    expect(vm.grantedSkills[1].empty).toBe(true);
    expect(vm.grantedSkills[3].skillId).toBe('arc_discharge');
    expect(vm.grantedSkills[3].sourceItemName).toBe('Sparks');
    expect(vm.grantedSkills[3].charges).toBe(0);
    expect(vm.grantedSkills[3].cooldownSteps).toBe(90);
  });
});
