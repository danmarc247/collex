import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { Paint } from '../../../src/sim/events';
import {
  ACTIVE_SKILL_ARCHETYPES,
  ACTIVE_SKILL_CATALOG,
  ACTIVE_SKILL_IDS,
  type ActiveSkillId,
  getSkillSpec,
  listSkillsByCategory,
  resolveSkillEffect,
  SKILL_CATALOG_BOUNDS,
  SKILL_CATEGORIES,
  validateSkillCatalogBounds,
} from '../../../src/sim/systems/skillCatalog';

const FORBIDDEN_FANTASY_PATTERN =
  /\b(mana|spell|spells|magic|magical|arcane|sorcery|wizard|mage|witch|warlock|necromancy|necromancer|hex|curse|blessing|holy|divine|sacred|rune|runes|sigil|enchant|enchanted|conjure|summon|ether|aether|spirit|soul|paladin|rogue|cleric|druid|potion|scroll|wand|staff|dragon|demon|goblin|elf|dwarf|orc|vampire|fireball|frostbolt|mythic)\b/i;

const FORBIDDEN_FILM_SET_PATTERN =
  /\b(film|movie|cinema|camera|director|auteur|gaffer|grip|standin|stand-in|stunt|soundstage|greenroom|clapboard|slate|rehearsal|script|scene|act|take|props|proptool|spotlight|keylight|key-light|cue|lens|audience|wardrobe|casting|actor|actress|studio)\b/i;

describe('skillCatalog module purity and structural integrity', () => {
  test('src/sim/systems/skillCatalog.ts has zero three, DOM, Math.random, or Date.now references', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/sim/systems/skillCatalog.ts'), 'utf8');
    expect(src).not.toMatch(/from\s+['"]three/);
    expect(src).not.toMatch(/\b(window|document|HTMLElement|localStorage)\b/);
    expect(src).not.toMatch(/\bMath\.random\b/);
    expect(src).not.toMatch(/\bDate\.now\b/);
  });

  test('ACTIVE_SKILL_CATALOG defines exactly 16 unique hard sci-fi skills (4 per archetype)', () => {
    const keys = Object.keys(ACTIVE_SKILL_CATALOG);
    const values = Object.values(ACTIVE_SKILL_CATALOG);

    expect(keys).toHaveLength(16);
    expect(ACTIVE_SKILL_IDS).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(new Set(values.map((s) => s.id)).size).toBe(16);
    expect(new Set(values.map((s) => s.name)).size).toBe(16);

    for (const arch of ACTIVE_SKILL_ARCHETYPES) {
      expect(listSkillsByCategory(arch)).toHaveLength(4);
    }

    let categoryTotal = 0;
    for (const cat of SKILL_CATEGORIES) {
      const group = listSkillsByCategory(cat);
      expect(group.length).toBeGreaterThanOrEqual(3);
      categoryTotal += group.length;
    }
    expect(categoryTotal).toBe(16);
  });

  test('validateSkillCatalogBounds passes on ACTIVE_SKILL_CATALOG and enforces strict bounds', () => {
    const result = validateSkillCatalogBounds();
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);

    for (const spec of Object.values(ACTIVE_SKILL_CATALOG)) {
      expect(spec.energyCost).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.energyCost.min);
      expect(spec.energyCost).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.energyCost.max);
      expect(spec.cooldownSteps).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.cooldownSteps.min);
      expect(spec.cooldownSteps).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.cooldownSteps.max);
      expect(spec.maxCharges).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.maxCharges.min);
      expect(spec.maxCharges).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.maxCharges.max);
      expect(spec.windupSteps).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.windupSteps.min);
      expect(spec.windupSteps).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.windupSteps.max);
      expect(spec.activeSteps).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.activeSteps.min);
      expect(spec.activeSteps).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.activeSteps.max);
      expect(spec.recoverySteps).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.recoverySteps.min);
      expect(spec.recoverySteps).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.recoverySteps.max);
      expect(spec.durationSteps).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.durationSteps.min);
      expect(spec.durationSteps).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.durationSteps.max);
      expect(spec.range).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.range.min);
      expect(spec.range).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.range.max);
      expect(spec.radius).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.radius.min);
      expect(spec.radius).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.radius.max);
      expect(spec.damageMult).toBeGreaterThanOrEqual(SKILL_CATALOG_BOUNDS.damageMult.min);
      expect(spec.damageMult).toBeLessThanOrEqual(SKILL_CATALOG_BOUNDS.damageMult.max);
      expect(typeof spec.dodgeCancelable).toBe('boolean');
    }

    // Broken catalog mutation check
    const broken = {
      ...ACTIVE_SKILL_CATALOG,
      gravity_well_sink: {
        ...ACTIVE_SKILL_CATALOG.gravity_well_sink,
        energyCost: -5,
        cooldownSteps: 10,
      },
    };
    const invalid = validateSkillCatalogBounds(broken);
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.some((e) => e.includes('energyCost'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('cooldownSteps'))).toBe(true);
  });

  test('naming hygiene: zero fantasy or film-set terms in any skill spec string', () => {
    for (const spec of Object.values(ACTIVE_SKILL_CATALOG)) {
      const fields = [
        spec.id,
        spec.name,
        spec.description,
        spec.paintSynergy.summary,
        spec.ailmentInteraction.summary,
        spec.tacticalEffect.tradeOff,
      ];
      for (const text of fields) {
        expect(text, `Fantasy term found in ${spec.id}: "${text}"`).not.toMatch(FORBIDDEN_FANTASY_PATTERN);
        expect(text, `Film-set term found in ${spec.id}: "${text}"`).not.toMatch(FORBIDDEN_FILM_SET_PATTERN);
      }
    }
  });
});

describe('getSkillSpec and listSkillsByCategory helpers', () => {
  test('getSkillSpec resolves all 16 skills and returns undefined for unknown or prototype keys', () => {
    for (const id of ACTIVE_SKILL_IDS) {
      const spec = getSkillSpec(id);
      expect(spec).toBeDefined();
      expect(spec.id).toBe(id);
    }

    expect(getSkillSpec('nonexistent_skill')).toBeUndefined();
    expect(getSkillSpec('toString')).toBeUndefined();
    expect(getSkillSpec('constructor')).toBeUndefined();
  });

  test('listSkillsByCategory filters cleanly by category or archetype without mutating catalog', () => {
    const mobility = listSkillsByCategory('mobility');
    expect(mobility.map((s) => s.id)).toEqual([
      'phase_shift_decoy_detonation',
      'optic_mirror_clone',
      'voltage_tether',
      'blink_strike_execution',
    ]);

    const spaceCc = listSkillsByCategory('space_cc');
    expect(spaceCc.map((s) => s.id)).toEqual([
      'gravity_well_sink',
      'cryo_bulkhead_stasis_dome',
      'magnetic_scrap_vortex',
      'kinetic_repulsor_slam',
    ]);

    // Mutating returned array does not alter subsequent lookups.
    spaceCc.pop();
    expect(listSkillsByCategory('space_cc')).toHaveLength(4);
    expect(listSkillsByCategory('invalid' as 'control')).toEqual([]);
  });
});

describe('OpenSpec numeric contracts and deterministic resolveSkillEffect across all 16 skills', () => {
  test('all 16 skills match exact OpenSpec numeric specs', () => {
    expect(ACTIVE_SKILL_CATALOG.gravity_well_sink).toMatchObject({
      energyCost: 35,
      cooldownSteps: 480,
      range: 8.0,
      radius: 6.5,
      durationSteps: 180,
    });
    expect(ACTIVE_SKILL_CATALOG.cryo_bulkhead_stasis_dome).toMatchObject({
      energyCost: 40,
      cooldownSteps: 600,
      radius: 4.5,
      durationSteps: 210,
    });
    expect(ACTIVE_SKILL_CATALOG.magnetic_scrap_vortex).toMatchObject({
      energyCost: 30,
      cooldownSteps: 540,
      range: 5.5,
      radius: 3.2,
      durationSteps: 240,
    });
    expect(ACTIVE_SKILL_CATALOG.kinetic_repulsor_slam).toMatchObject({
      energyCost: 25,
      cooldownSteps: 360,
      range: 5.0,
      radius: 5.0,
    });
    expect(ACTIVE_SKILL_CATALOG.arc_chain_singularity).toMatchObject({
      energyCost: 35,
      cooldownSteps: 420,
      radius: 4.5,
    });
    expect(ACTIVE_SKILL_CATALOG.slag_meltdown_nova).toMatchObject({
      energyCost: 45,
      cooldownSteps: 600,
      windupSteps: 30,
      radius: 7.0,
      durationSteps: 240,
    });
    expect(ACTIVE_SKILL_CATALOG.corrosive_slurry_trench).toMatchObject({
      energyCost: 30,
      cooldownSteps: 450,
      range: 9.0,
      activeSteps: 24,
      durationSteps: 300,
    });
    expect(ACTIVE_SKILL_CATALOG.thermal_lance_sweep).toMatchObject({
      energyCost: 50,
      cooldownSteps: 540,
      range: 12.0,
      durationSteps: 90,
      dodgeCancelable: false,
    });
    expect(ACTIVE_SKILL_CATALOG.phase_shift_decoy_detonation).toMatchObject({
      energyCost: 30,
      cooldownSteps: 420,
      range: 6.5,
      durationSteps: 150,
    });
    expect(ACTIVE_SKILL_CATALOG.optic_mirror_clone).toMatchObject({
      energyCost: 35,
      cooldownSteps: 540,
      range: 1.8,
      durationSteps: 360,
      damageMult: 0.65,
    });
    expect(ACTIVE_SKILL_CATALOG.voltage_tether).toMatchObject({
      energyCost: 20,
      cooldownSteps: 300,
      range: 10.0,
      durationSteps: 90,
    });
    expect(ACTIVE_SKILL_CATALOG.blink_strike_execution).toMatchObject({
      energyCost: 25,
      cooldownSteps: 360,
      range: 8.0,
      radius: 2.0,
      damageMult: 1.4,
    });
    expect(ACTIVE_SKILL_CATALOG.telemetry_time_dilation).toMatchObject({
      energyCost: 45,
      cooldownSteps: 720,
      radius: 6.0,
      durationSteps: 240,
    });
    expect(ACTIVE_SKILL_CATALOG.emp_blackout_pulse).toMatchObject({
      energyCost: 40,
      cooldownSteps: 600,
      radius: 8.0,
      durationSteps: 90,
    });
    expect(ACTIVE_SKILL_CATALOG.capacitor_overdrive_surge).toMatchObject({
      energyCost: 0,
      cooldownSteps: 720,
      durationSteps: 300,
    });
    expect(ACTIVE_SKILL_CATALOG.orbital_rail_lock).toMatchObject({
      energyCost: 50,
      cooldownSteps: 780,
      range: 12.0,
      radius: 3.5,
      durationSteps: 90,
      damageMult: 4.2,
    });
  });

  test('resolveSkillEffect is pure and deterministic across all 16 skills', () => {
    const ctx = {
      baseWeaponDamage: 40,
      floorPaint: Paint.CYAN,
      targetAilments: ['burn', 'cryo'] as const,
      targetHpRatio: 0.3,
      targetCrowdControlled: true,
      targetMass: 0.8,
      dragDistanceM: 3,
      wallSlamWithinWindow: true,
      attackCount: 5,
      operatorStaticDebt: 20,
      cooldownReductionPct: 20,
    };

    for (const id of ACTIVE_SKILL_IDS) {
      const first = resolveSkillEffect(id, ctx);
      const second = resolveSkillEffect(id, ctx);
      expect(first).toEqual(second);
    }

    expect(() => resolveSkillEffect('unknown_skill' as ActiveSkillId)).toThrow(/Unknown active skill/);
  });

  test('Space & CC synergies: Gravity Well, Cryo Dome, Magnetic Vortex, Kinetic Repulsor', () => {
    const wellBare = resolveSkillEffect('gravity_well_sink', { floorPaint: Paint.NONE });
    const wellCyan = resolveSkillEffect('gravity_well_sink', { floorPaint: Paint.CYAN });
    const wellBoss = resolveSkillEffect('gravity_well_sink', { floorPaint: Paint.CYAN, targetIsBoss: true });
    expect(wellBare.pullSpeedMps).toBe(7.5);
    expect(wellCyan.pullSpeedMps).toBeCloseTo(10.5);
    expect(wellBoss.pullSpeedMps).toBe(0);

    const cryoShatter = resolveSkillEffect('cryo_bulkhead_stasis_dome', {
      baseWeaponDamage: 100,
      targetAilments: ['cryo'],
    });
    expect(cryoShatter.reactionTriggered).toBe('shatter');
    expect(cryoShatter.damage).toBe(145);
    expect(cryoShatter.paintStamped).toBe(Paint.WHITE);

    const vortexOchre = resolveSkillEffect('magnetic_scrap_vortex', { floorPaint: Paint.OCHRE });
    const vortexCrimson = resolveSkillEffect('magnetic_scrap_vortex', { floorPaint: Paint.CRIMSON });
    expect(vortexOchre.armorShredPct).toBe(35);
    expect(vortexOchre.ailmentApplied).toBe('poison');
    expect(vortexCrimson.ailmentApplied).toBe('burn');

    const repulsorFoamWall = resolveSkillEffect('kinetic_repulsor_slam', {
      baseWeaponDamage: 100,
      floorPaint: Paint.FOAM,
      wallSlamWithinWindow: true,
      targetIsBoss: true,
    });
    expect(repulsorFoamWall.knockbackSpeedMps).toBeCloseTo(14.85);
    expect(repulsorFoamWall.reflectDamageMult).toBe(1.6);
    expect(repulsorFoamWall.stagger).toBe(120);
    expect(repulsorFoamWall.damage).toBeCloseTo(249.75);
  });

  test('Elemental Overdrive synergies: Arc-Chain, Slag Meltdown, Corrosive Slurry, Thermal Lance', () => {
    const arc = resolveSkillEffect('arc_chain_singularity', {
      baseWeaponDamage: 40,
      floorPaint: Paint.CYAN,
      targetAilments: ['burn'],
    });
    expect(arc.chainMaxTargets).toBe(9);
    expect(arc.ailmentApplied).toBe('shock');
    expect(arc.ailmentBuildup).toBe(100);
    expect(arc.reactionTriggered).toBe('overload');
    expect(arc.selfStaticDebtDelta).toBe(25);

    const slag = resolveSkillEffect('slag_meltdown_nova', {
      baseWeaponDamage: 50,
      floorPaint: Paint.OCHRE,
      targetAilments: ['poison'],
    });
    expect(slag.paintStamped).toBe(Paint.AMBER);
    expect(slag.paintConvertedFrom).toEqual([Paint.OCHRE, Paint.CRIMSON]);
    expect(slag.reactionTriggered).toBe('volatile_slag');
    expect(slag.selfBurnPer60Steps).toBe(15);

    const slurryDefault = resolveSkillEffect('corrosive_slurry_trench', { floorPaint: Paint.OCHRE });
    const slurryAnchored = resolveSkillEffect('corrosive_slurry_trench', {
      floorPaint: Paint.OCHRE,
      hasAnchorBoots: true,
    });
    expect(slurryDefault.armorShredPct).toBe(40);
    expect(slurryDefault.ailmentBuildup).toBe(46);
    expect(slurryDefault.operatorMoveSpeedMult).toBe(0.6);
    expect(slurryAnchored.operatorMoveSpeedMult).toBe(1);

    const lance = resolveSkillEffect('thermal_lance_sweep', {
      baseWeaponDamage: 100,
      targetAilments: ['cryo'],
    });
    expect(lance.reactionTriggered).toBe('thermal_shock');
    expect(lance.critChanceBonusPct).toBe(60);
    expect(lance.operatorMoveSpeedMult).toBe(0.35);
    expect(lance.paintStamped).toBe(Paint.AMBER);
  });

  test('Mobility & Deception synergies: Phase-Shift, Optic Mirror, Voltage Tether, Blink-Strike', () => {
    const phase = resolveSkillEffect('phase_shift_decoy_detonation', { floorPaint: Paint.CYAN });
    expect(phase.effectiveRadius).toBe(6.0);
    expect(phase.ailmentCleansed).toBe('burn');
    expect(phase.selfStaticDebtDelta).toBe(25);
    expect(phase.ailmentApplied).toBe('shock');

    const mirror = resolveSkillEffect('optic_mirror_clone', { baseWeaponDamage: 100, attackCount: 3 });
    expect(mirror.damage).toBe(65);
    expect(mirror.selfStaticDebtDelta).toBe(24);

    const tetherHazard = resolveSkillEffect('voltage_tether', {
      baseWeaponDamage: 100,
      floorPaint: Paint.AMBER,
      targetMass: 0.8,
      dragDistanceM: 4,
    });
    expect(tetherHazard.damage).toBeCloseTo(276);
    expect(tetherHazard.synergyTags).toContain('hazard_drag_amplified');

    const execKill = resolveSkillEffect('blink_strike_execution', {
      baseWeaponDamage: 100,
      targetHpRatio: 0.2,
    });
    expect(execKill.damage).toBe(260);
    expect(execKill.cooldownReset).toBe(true);
    expect(execKill.energyRefund).toBe(15);

    const execFailShielded = resolveSkillEffect('blink_strike_execution', {
      baseWeaponDamage: 100,
      targetHpRatio: 0.8,
      targetShielded: true,
    });
    expect(execFailShielded.cooldownReset).toBe(false);
    expect(execFailShielded.frictionDelta).toBe(1);
  });

  test('Telemetry & Boss-Breaker synergies: Time-Dilation, EMP Blackout, Overdrive, Orbital Rail-Lock', () => {
    const dilation = resolveSkillEffect('telemetry_time_dilation');
    expect(dilation.targetTimeScale).toBe(0.4);
    expect(dilation.staggerExtensionMult).toBe(2.5);

    const emp = resolveSkillEffect('emp_blackout_pulse', { floorPaint: Paint.CYAN });
    expect(emp.effectiveRadius).toBe(9.5);
    expect(emp.shieldStripPct).toBe(100);
    expect(emp.stagger).toBe(90);
    expect(emp.ailmentApplied).toBe('shock');

    const overdriveSafe = resolveSkillEffect('capacitor_overdrive_surge', {
      attackCount: 4,
      operatorStaticDebt: 10,
    });
    expect(overdriveSafe.effectiveEnergyCost).toBe(0);
    expect(overdriveSafe.selfStaticDebtDelta).toBe(32);
    expect(overdriveSafe.selfShockBuildup).toBe(0);

    const overdriveBackfire = resolveSkillEffect('capacitor_overdrive_surge', {
      attackCount: 9,
      operatorStaticDebt: 0,
    });
    expect(overdriveBackfire.selfStaticDebtDelta).toBe(72);
    expect(overdriveBackfire.selfShockBuildup).toBe(60);

    const orbitalDuringOverdrive = resolveSkillEffect('orbital_rail_lock', {
      baseWeaponDamage: 100,
      targetCrowdControlled: true,
      targetIsBoss: true,
      overdriveActive: true,
      cooldownReductionPct: 25,
    });
    expect(orbitalDuringOverdrive.effectiveEnergyCost).toBe(0);
    expect(orbitalDuringOverdrive.effectiveCooldownSteps).toBe(585);
    expect(orbitalDuringOverdrive.guaranteedCrit).toBe(true);
    expect(orbitalDuringOverdrive.critDamageBonusPct).toBe(50);
    expect(orbitalDuringOverdrive.damage).toBe(630);
    expect(orbitalDuringOverdrive.stagger).toBe(180);
    expect(orbitalDuringOverdrive.armorShredPct).toBe(50);
    expect(orbitalDuringOverdrive.paintStamped).toBe(Paint.VOID);
  });
});
