/**
 * Pure simulation definitions and combat helpers for the five Sector 01 weapon classes:
 * `halberd` (Sonic Pole-Cannon), `baton` (Arc-Baton), `shotgun` (Pneumatic Cannon),
 * `rifle` (Rail-Rifle), and `proptool` (Rigged Floodlight).
 *
 * Zero Three.js, zero DOM, zero non-deterministic RNG, zero wall-clock timers.
 * All step timings run on the fixed 60 Hz simulation step (`1/60 s`).
 */

import { linear } from '../curves';
import { createRng } from '../rng';
import { STEP } from '../sim';
import { ENEMY, PLAYER, RIFLE_STILL, STATIC_DEBT, WEAPONS, type WeaponStats } from '../tuning';
import { WEAPON_CLASS_NAMES, WEAPON_CLASSES, type WeaponClass } from './types';

const DEG = Math.PI / 180;

/** Fixed simulation step duration in seconds (60 Hz). */
export const WEAPON_FIXED_STEP_S = STEP;

/** Number of steps after a swing ends during which the next attack continues the 3-hit combo. */
export const COMBO_WINDOW_STEPS = PLAYER.comboWindow;

/** Stationary step threshold at which Rail-Rifle gains its +50% still-crit bonus. */
export const RIFLE_STILL_CRIT_THRESHOLD_STEPS = 30;
/** +50% stationary bonus applied to Rail-Rifle damage and crit multiplier. */
export const RIFLE_STILL_CRIT_BONUS_PCT = 50;

/** Arc-Baton light-hit stacks required for a full Static Debt heavy discharge. */
export const BATON_STATIC_DEBT_MAX_STACKS = 3;
/** Shock ailment threshold for triggering shock on a target. */
export const BATON_SHOCK_THRESHOLD = 100;

export type WeaponAilmentKind = 'stagger' | 'shock' | 'blind' | 'paint';

export type ComboAttackKind = 'light' | 'heavy';

export interface Sector1WeaponComboStep {
  readonly index: 0 | 1 | 2;
  readonly attackKind: ComboAttackKind;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverSteps: number;
  readonly totalSteps: number;
  readonly arcDeg: number;
  readonly arcRad: number;
  readonly range: number;
  readonly damageMult: number;
  readonly energyCost: number;
  readonly knockback: number;
  readonly stagger: number;
  readonly ailmentBuildup: Readonly<Partial<Record<WeaponAilmentKind, number>>>;
}

export interface StaticDebtConfig {
  readonly maxStacks: number;
  readonly chargePerLightHit: number;
  readonly maxCharge: number;
  readonly shockBuildupPerLight: number;
  readonly heavyDischargeShockPerStack: number;
  readonly heavyDischargeBaseShock: number;
  readonly shockThreshold: number;
  readonly dischargeDamageMult: number;
  readonly dischargeRadius: number;
  readonly dischargeStagger: number;
}

export interface StillCritConfig {
  readonly minStillSteps: number;
  readonly damageBonusPct: number;
  readonly critMultBonusPct: number;
  readonly fullRampSteps: number;
  readonly maxRampMult: number;
}

export interface PointBlankConfig {
  readonly range: number;
  readonly damageBonusPct: number;
  readonly staggerBonusPct: number;
}

export interface FloodlightConfig {
  readonly coneDeg: number;
  readonly blindSteps: number;
  readonly blindBuildup: number;
  readonly blindThreshold: number;
  readonly paintRadius: number;
}

export interface Sector1WeaponDef {
  readonly weaponClass: WeaponClass;
  readonly displayName: string;
  readonly archetype: string;
  readonly baseDamage: number;
  readonly combo: readonly [Sector1WeaponComboStep, Sector1WeaponComboStep, Sector1WeaponComboStep];
  readonly projectile: WeaponStats['projectile'];
  readonly staticDebt: StaticDebtConfig | null;
  readonly stillCrit: StillCritConfig | null;
  readonly pointBlank: PointBlankConfig | null;
  readonly floodlight: FloodlightConfig | null;
}

function makeComboStep(
  index: 0 | 1 | 2,
  attackKind: ComboAttackKind,
  windupSteps: number,
  activeSteps: number,
  recoverSteps: number,
  arcDeg: number,
  range: number,
  damageMult: number,
  energyCost: number,
  knockback: number,
  stagger: number,
  ailmentBuildup: Readonly<Partial<Record<WeaponAilmentKind, number>>>,
): Sector1WeaponComboStep {
  return {
    index,
    attackKind,
    windupSteps,
    activeSteps,
    recoverSteps,
    totalSteps: windupSteps + activeSteps + recoverSteps,
    arcDeg,
    arcRad: arcDeg * DEG,
    range,
    damageMult,
    energyCost,
    knockback,
    stagger,
    ailmentBuildup,
  };
}

const HALBERD_BASE = WEAPONS.halberd;
const BATON_BASE = WEAPONS.baton;
const SHOTGUN_BASE = WEAPONS.shotgun;
const RIFLE_BASE = WEAPONS.rifle;

/** Canonical definitions for all 5 Sector 01 weapon classes. */
export const SECTOR1_WEAPONS: Readonly<Record<WeaponClass, Sector1WeaponDef>> = {
  halberd: {
    weaponClass: 'halberd',
    displayName: WEAPON_CLASS_NAMES.halberd,
    archetype: 'Sonic Pole-Cannon',
    baseDamage: HALBERD_BASE.baseDamage,
    combo: [
      makeComboStep(
        0,
        'light',
        HALBERD_BASE.windup[0],
        HALBERD_BASE.active[0],
        HALBERD_BASE.recover[0],
        150,
        HALBERD_BASE.range[0],
        HALBERD_BASE.mult[0],
        0,
        HALBERD_BASE.knockback,
        HALBERD_BASE.stagger,
        { stagger: HALBERD_BASE.stagger, paint: 20 },
      ),
      makeComboStep(
        1,
        'light',
        HALBERD_BASE.windup[1],
        HALBERD_BASE.active[1],
        HALBERD_BASE.recover[1],
        150,
        HALBERD_BASE.range[1],
        HALBERD_BASE.mult[1],
        0,
        HALBERD_BASE.knockback,
        Math.round(HALBERD_BASE.stagger * 1.15),
        { stagger: Math.round(HALBERD_BASE.stagger * 1.15), paint: 25 },
      ),
      makeComboStep(
        2,
        'heavy',
        HALBERD_BASE.windup[2],
        HALBERD_BASE.active[2],
        HALBERD_BASE.recover[2],
        360,
        HALBERD_BASE.range[2],
        HALBERD_BASE.mult[2],
        12,
        HALBERD_BASE.knockback * 1.35,
        Math.round(HALBERD_BASE.stagger * 1.6),
        { stagger: Math.round(HALBERD_BASE.stagger * 1.6), paint: 40 },
      ),
    ],
    projectile: null,
    staticDebt: null,
    stillCrit: null,
    pointBlank: null,
    floodlight: null,
  },
  baton: {
    weaponClass: 'baton',
    displayName: WEAPON_CLASS_NAMES.baton,
    archetype: 'Arc-Baton',
    baseDamage: BATON_BASE.baseDamage,
    combo: [
      makeComboStep(
        0,
        'light',
        BATON_BASE.windup[0],
        BATON_BASE.active[0],
        BATON_BASE.recover[0],
        100,
        BATON_BASE.range[0],
        BATON_BASE.mult[0],
        0,
        BATON_BASE.knockback,
        BATON_BASE.stagger,
        { stagger: BATON_BASE.stagger, shock: 20 },
      ),
      makeComboStep(
        1,
        'light',
        BATON_BASE.windup[1],
        BATON_BASE.active[1],
        BATON_BASE.recover[1],
        100,
        BATON_BASE.range[1],
        BATON_BASE.mult[1],
        0,
        BATON_BASE.knockback,
        BATON_BASE.stagger,
        { stagger: BATON_BASE.stagger, shock: 20 },
      ),
      makeComboStep(
        2,
        'heavy',
        BATON_BASE.windup[2],
        BATON_BASE.active[2],
        BATON_BASE.recover[2],
        120,
        BATON_BASE.range[2],
        BATON_BASE.mult[2],
        10,
        BATON_BASE.knockback * 1.5,
        Math.round(BATON_BASE.stagger * 1.4),
        { stagger: Math.round(BATON_BASE.stagger * 1.4), shock: 45 },
      ),
    ],
    projectile: null,
    staticDebt: {
      maxStacks: BATON_STATIC_DEBT_MAX_STACKS,
      chargePerLightHit: 34,
      maxCharge: STATIC_DEBT.max,
      shockBuildupPerLight: 20,
      heavyDischargeShockPerStack: 35,
      heavyDischargeBaseShock: 15,
      shockThreshold: BATON_SHOCK_THRESHOLD,
      dischargeDamageMult: STATIC_DEBT.damageMult,
      dischargeRadius: STATIC_DEBT.radius,
      dischargeStagger: STATIC_DEBT.stagger,
    },
    stillCrit: null,
    pointBlank: null,
    floodlight: null,
  },
  shotgun: {
    weaponClass: 'shotgun',
    displayName: WEAPON_CLASS_NAMES.shotgun,
    archetype: 'Pneumatic Cannon',
    baseDamage: SHOTGUN_BASE.baseDamage,
    combo: [
      makeComboStep(
        0,
        'light',
        SHOTGUN_BASE.windup[0],
        SHOTGUN_BASE.active[0],
        SHOTGUN_BASE.recover[0],
        34,
        SHOTGUN_BASE.range[0],
        SHOTGUN_BASE.mult[0],
        8,
        SHOTGUN_BASE.knockback,
        SHOTGUN_BASE.stagger,
        { stagger: SHOTGUN_BASE.stagger },
      ),
      makeComboStep(
        1,
        'light',
        SHOTGUN_BASE.windup[1],
        SHOTGUN_BASE.active[1],
        SHOTGUN_BASE.recover[1],
        34,
        SHOTGUN_BASE.range[1],
        1.05,
        8,
        SHOTGUN_BASE.knockback,
        SHOTGUN_BASE.stagger,
        { stagger: SHOTGUN_BASE.stagger },
      ),
      makeComboStep(
        2,
        'heavy',
        SHOTGUN_BASE.windup[2],
        SHOTGUN_BASE.active[2],
        SHOTGUN_BASE.recover[2] + 4,
        42,
        SHOTGUN_BASE.range[2],
        1.25,
        16,
        SHOTGUN_BASE.knockback * 1.25,
        Math.round(SHOTGUN_BASE.stagger * 1.5),
        { stagger: Math.round(SHOTGUN_BASE.stagger * 1.5), paint: 30 },
      ),
    ],
    projectile: SHOTGUN_BASE.projectile,
    staticDebt: null,
    stillCrit: null,
    pointBlank: {
      range: 2.5,
      damageBonusPct: 25,
      staggerBonusPct: 50,
    },
    floodlight: null,
  },
  rifle: {
    weaponClass: 'rifle',
    displayName: WEAPON_CLASS_NAMES.rifle,
    archetype: 'Rail-Rifle',
    baseDamage: RIFLE_BASE.baseDamage,
    combo: [
      makeComboStep(
        0,
        'light',
        RIFLE_BASE.windup[0],
        RIFLE_BASE.active[0],
        RIFLE_BASE.recover[0],
        0,
        RIFLE_BASE.range[0],
        RIFLE_BASE.mult[0],
        6,
        RIFLE_BASE.knockback,
        RIFLE_BASE.stagger,
        { stagger: RIFLE_BASE.stagger },
      ),
      makeComboStep(
        1,
        'light',
        RIFLE_BASE.windup[1],
        RIFLE_BASE.active[1],
        RIFLE_BASE.recover[1],
        0,
        RIFLE_BASE.range[1],
        1.05,
        6,
        RIFLE_BASE.knockback,
        RIFLE_BASE.stagger,
        { stagger: RIFLE_BASE.stagger },
      ),
      makeComboStep(
        2,
        'heavy',
        RIFLE_BASE.windup[2] + 2,
        RIFLE_BASE.active[2],
        RIFLE_BASE.recover[2] + 4,
        0,
        RIFLE_BASE.range[2],
        1.35,
        14,
        RIFLE_BASE.knockback * 1.4,
        Math.round(RIFLE_BASE.stagger * 1.4),
        { stagger: Math.round(RIFLE_BASE.stagger * 1.4) },
      ),
    ],
    projectile: RIFLE_BASE.projectile,
    staticDebt: null,
    stillCrit: {
      minStillSteps: RIFLE_STILL_CRIT_THRESHOLD_STEPS,
      damageBonusPct: RIFLE_STILL_CRIT_BONUS_PCT,
      critMultBonusPct: RIFLE_STILL_CRIT_BONUS_PCT,
      fullRampSteps: RIFLE_STILL.fullSteps,
      maxRampMult: RIFLE_STILL.maxMult,
    },
    pointBlank: null,
    floodlight: null,
  },
  proptool: {
    weaponClass: 'proptool',
    displayName: WEAPON_CLASS_NAMES.proptool,
    archetype: 'Rigged Floodlight',
    baseDamage: 11,
    combo: [
      makeComboStep(0, 'light', 7, 4, 10, 75, 5.5, 1.0, 0, 0.4, 16, { stagger: 16, blind: 35, paint: 40 }),
      makeComboStep(1, 'light', 7, 4, 10, 75, 5.5, 1.1, 0, 0.4, 18, { stagger: 18, blind: 40, paint: 45 }),
      makeComboStep(2, 'heavy', 9, 5, 14, 110, 6.5, 1.4, 12, 0.8, 28, {
        stagger: 28,
        blind: 75,
        paint: 75,
      }),
    ],
    projectile: null,
    staticDebt: null,
    stillCrit: null,
    pointBlank: null,
    floodlight: {
      coneDeg: 75,
      blindSteps: 120,
      blindBuildup: 50,
      blindThreshold: 100,
      paintRadius: 2.2,
    },
  },
};

/** Returns the Sector 01 definition for a weapon class. */
export function getWeaponDef(weaponClass: WeaponClass): Sector1WeaponDef {
  return SECTOR1_WEAPONS[weaponClass];
}

/** Lists all 5 Sector 01 weapon class ids in canonical order. */
export function listSector1WeaponClasses(): readonly WeaponClass[] {
  return WEAPON_CLASSES;
}

/** Scales step counts by `attackSpeedPct`, clamped to at least 1 step. */
export function scaleAttackSteps(baseSteps: number, attackSpeedPct = 0): number {
  const speedScale = Math.max(0.25, 1 + attackSpeedPct / 100);
  return Math.max(1, Math.round(baseSteps / speedScale));
}

export interface ComboStepTiming {
  readonly comboIndex: 0 | 1 | 2;
  readonly attackKind: ComboAttackKind;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverSteps: number;
  readonly totalSteps: number;
  readonly durationS: number;
}

/** Computes scaled 60 Hz step timings for a specific combo index (`0..2`). */
export function getComboTimings(
  weaponClass: WeaponClass,
  comboIndex: 0 | 1 | 2,
  attackSpeedPct = 0,
): ComboStepTiming {
  const stepDef = SECTOR1_WEAPONS[weaponClass].combo[comboIndex];
  const windupSteps = scaleAttackSteps(stepDef.windupSteps, attackSpeedPct);
  const activeSteps = scaleAttackSteps(stepDef.activeSteps, attackSpeedPct);
  const recoverSteps = scaleAttackSteps(stepDef.recoverSteps, attackSpeedPct);
  const totalSteps = windupSteps + activeSteps + recoverSteps;
  return {
    comboIndex,
    attackKind: stepDef.attackKind,
    windupSteps,
    activeSteps,
    recoverSteps,
    totalSteps,
    durationS: totalSteps * WEAPON_FIXED_STEP_S,
  };
}

export type WeaponAttackPhase = 'idle' | 'windup' | 'active' | 'recover';

export interface WeaponSimState {
  weaponClass: WeaponClass;
  phase: WeaponAttackPhase;
  phaseStep: number;
  windupSteps: number;
  activeSteps: number;
  recoverSteps: number;
  comboIndex: 0 | 1 | 2;
  comboWindowSteps: number;
  stillSteps: number;
  staticDebtStacks: number;
  staticDebtCharge: number;
  energy: number;
  energyMax: number;
  attackAngle: number;
  tick: number;
}

/** Creates a deterministic per-actor weapon combat state for pure fixed-step testing/simulation. */
export function createWeaponSimState(
  weaponClass: WeaponClass = 'halberd',
  energyMax: number = PLAYER.baseEnergy,
): WeaponSimState {
  return {
    weaponClass,
    phase: 'idle',
    phaseStep: 0,
    windupSteps: 0,
    activeSteps: 0,
    recoverSteps: 0,
    comboIndex: 0,
    comboWindowSteps: 0,
    stillSteps: 0,
    staticDebtStacks: 0,
    staticDebtCharge: 0,
    energy: energyMax,
    energyMax,
    attackAngle: 0,
    tick: 0,
  };
}

export interface WeaponStepInput {
  readonly moving?: boolean;
  readonly attackKind?: ComboAttackKind | null;
  readonly aimAngle?: number;
  readonly attackSpeedPct?: number;
}

export interface WeaponStepResult {
  readonly tick: number;
  readonly startedAttack: boolean;
  readonly activeHitTriggered: boolean;
  readonly comboIndex: 0 | 1 | 2;
  readonly phase: WeaponAttackPhase;
  readonly stillSteps: number;
  readonly energy: number;
}

/** Starts a combo attack if idle and affordable; returns whether an attack started. */
export function startWeaponAttack(
  state: WeaponSimState,
  attackKind: ComboAttackKind = 'light',
  aimAngle = state.attackAngle,
  attackSpeedPct = 0,
): boolean {
  if (state.phase !== 'idle') return false;
  const def = SECTOR1_WEAPONS[state.weaponClass];
  let nextCombo: 0 | 1 | 2;
  if (attackKind === 'heavy') {
    nextCombo = 2;
  } else {
    nextCombo = state.comboWindowSteps > 0 ? (((state.comboIndex + 1) % 3) as 0 | 1 | 2) : 0;
  }
  const stepDef = def.combo[nextCombo];
  if (state.energy < stepDef.energyCost) return false;

  const timing = getComboTimings(state.weaponClass, nextCombo, attackSpeedPct);
  state.energy -= stepDef.energyCost;
  state.comboIndex = nextCombo;
  state.windupSteps = timing.windupSteps;
  state.activeSteps = timing.activeSteps;
  state.recoverSteps = timing.recoverSteps;
  state.phase = 'windup';
  state.phaseStep = 0;
  state.comboWindowSteps = 0;
  state.attackAngle = aimAngle;
  return true;
}

/** Advances weapon combo state by one fixed step (`1/60 s`). */
export function stepWeaponCombo(state: WeaponSimState, input: WeaponStepInput = {}): WeaponStepResult {
  state.tick += 1;
  if (input.moving) {
    state.stillSteps = 0;
  } else {
    state.stillSteps += 1;
  }

  state.energy = Math.min(state.energyMax, state.energy + PLAYER.energyRegenPerSecond * WEAPON_FIXED_STEP_S);

  let startedAttack = false;
  if (input.attackKind && state.phase === 'idle') {
    startedAttack = startWeaponAttack(
      state,
      input.attackKind,
      input.aimAngle ?? state.attackAngle,
      input.attackSpeedPct ?? 0,
    );
  }

  let activeHitTriggered = false;
  if (state.phase !== 'idle') {
    state.phaseStep += 1;
    if (state.phase === 'windup' && state.phaseStep >= state.windupSteps) {
      state.phase = 'active';
      state.phaseStep = 0;
      activeHitTriggered = true;
    } else if (state.phase === 'active' && state.phaseStep >= state.activeSteps) {
      state.phase = 'recover';
      state.phaseStep = 0;
    } else if (state.phase === 'recover' && state.phaseStep >= state.recoverSteps) {
      state.phase = 'idle';
      state.phaseStep = 0;
      state.comboWindowSteps = COMBO_WINDOW_STEPS;
    }
  } else if (state.comboWindowSteps > 0) {
    state.comboWindowSteps -= 1;
  }

  return {
    tick: state.tick,
    startedAttack,
    activeHitTriggered,
    comboIndex: state.comboIndex,
    phase: state.phase,
    stillSteps: state.stillSteps,
    energy: state.energy,
  };
}

/** Shortest signed angle difference in `[-PI, PI]`. */
export function shortestAngleDiff(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Checks whether a target circle `(targetX, targetZ, targetRadius)` lies inside a weapon's
 * forward arc (`arcRad` centred on `attackAngle`, where `0` faces `+z` and `+PI/2` faces `+x`).
 */
export function isTargetInWeaponArc(
  originX: number,
  originZ: number,
  attackAngle: number,
  arcRad: number,
  range: number,
  targetX: number,
  targetZ: number,
  targetRadius = 0,
): boolean {
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const dist = Math.hypot(dx, dz);
  if (dist > range + Math.max(0, targetRadius)) return false;
  if (arcRad >= Math.PI * 2 - 1e-6 || dist <= 1e-6) return true;
  const bearing = Math.atan2(dx, dz);
  const angularSlack = Math.asin(Math.min(1, Math.max(0, targetRadius) / dist));
  return Math.abs(shortestAngleDiff(bearing, attackAngle)) <= arcRad / 2 + angularSlack;
}

export interface SweepTargetInput {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly radius?: number;
  readonly stagger?: number;
  readonly staggerResist?: number;
}

export interface SweepHitResult {
  readonly targetId: number;
  readonly damage: number;
  readonly crit: boolean;
  readonly staggerApplied: number;
  readonly totalStagger: number;
  readonly staggered: boolean;
  readonly staggerFrames: number;
}

export interface HalberdSweepResult {
  readonly seed: number;
  readonly comboIndex: 0 | 1 | 2;
  readonly arcDeg: number;
  readonly range: number;
  readonly hits: readonly SweepHitResult[];
}

/**
 * Resolves a Sonic Pole-Cannon (`halberd`) sweep against candidate targets deterministically,
 * applying physical/sonic damage and stagger frames across its wide arc.
 */
export function resolveHalberdSweep(params: {
  readonly seed: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly attackAngle?: number;
  readonly comboIndex?: 0 | 1 | 2;
  readonly baseDamage?: number;
  readonly critChance?: number;
  readonly critMult?: number;
  readonly staggerPct?: number;
  readonly enemies: readonly SweepTargetInput[];
}): HalberdSweepResult {
  const rng = createRng(params.seed);
  const comboIndex = params.comboIndex ?? 0;
  const def = SECTOR1_WEAPONS.halberd;
  const stepDef = def.combo[comboIndex];
  const originX = params.originX ?? 0;
  const originZ = params.originZ ?? 0;
  const attackAngle = params.attackAngle ?? 0;
  const baseDamage = params.baseDamage ?? def.baseDamage;
  const critChance = Math.max(0, Math.min(1, params.critChance ?? PLAYER.baseCritPct / 100));
  const critMult = Math.max(1, params.critMult ?? PLAYER.critMult);
  const staggerScale = Math.max(0, 1 + (params.staggerPct ?? 0) / 100);

  const hits: SweepHitResult[] = [];
  for (const enemy of params.enemies) {
    if (
      !isTargetInWeaponArc(
        originX,
        originZ,
        attackAngle,
        stepDef.arcRad,
        stepDef.range,
        enemy.x,
        enemy.z,
        enemy.radius ?? 0.4,
      )
    ) {
      continue;
    }
    const crit = rng.chance(critChance);
    const damage = Math.round(baseDamage * stepDef.damageMult * (crit ? critMult : 1) * 10) / 10;
    const resist = Math.max(0.1, enemy.staggerResist ?? 1);
    const staggerApplied = Math.round(((stepDef.stagger * staggerScale) / resist) * 10) / 10;
    const totalStagger = (enemy.stagger ?? 0) + staggerApplied;
    const staggered = totalStagger >= 100 || staggerApplied > 0;
    const staggerFrames =
      totalStagger >= 100
        ? ENEMY.staggerSteps
        : Math.max(1, Math.round((staggerApplied / 100) * ENEMY.staggerSteps));

    hits.push({
      targetId: enemy.id,
      damage,
      crit,
      staggerApplied,
      totalStagger,
      staggered,
      staggerFrames,
    });
  }

  return {
    seed: params.seed,
    comboIndex,
    arcDeg: stepDef.arcDeg,
    range: stepDef.range,
    hits,
  };
}

export interface BatonLightHitResult {
  readonly stacks: number;
  readonly maxStacks: number;
  readonly charge: number;
  readonly shockBuildupAdded: number;
}

/** Records a light Arc-Baton hit, accumulating Static Debt stacks (`0..3`) and shock buildup. */
export function applyBatonLightHit(state: WeaponSimState, shockResistPct = 0): BatonLightHitResult {
  const cfg = SECTOR1_WEAPONS.baton.staticDebt as StaticDebtConfig;
  state.staticDebtStacks = Math.min(cfg.maxStacks, state.staticDebtStacks + 1);
  state.staticDebtCharge = Math.min(cfg.maxCharge, state.staticDebtCharge + cfg.chargePerLightHit);
  const resistFactor = 1 - Math.max(0, Math.min(75, shockResistPct)) / 100;
  const shockBuildupAdded = Math.round(cfg.shockBuildupPerLight * resistFactor * 10) / 10;
  return {
    stacks: state.staticDebtStacks,
    maxStacks: cfg.maxStacks,
    charge: state.staticDebtCharge,
    shockBuildupAdded,
  };
}

export interface BatonDischargeResult {
  readonly discharged: boolean;
  readonly stacksConsumed: number;
  readonly bonusDamage: number;
  readonly shockBuildup: number;
  readonly shockTriggered: boolean;
  readonly stagger: number;
  readonly radius: number;
}

/**
 * Triggers a heavy Arc-Baton strike that discharges accumulated Static Debt stacks into shock buildup,
 * triggering the shock ailment when `totalShockBuildup >= shockThreshold`.
 */
export function triggerBatonHeavyDischarge(
  state: WeaponSimState,
  params: {
    readonly baseDamage?: number;
    readonly targetShockBuildup?: number;
    readonly targetShockResistPct?: number;
  } = {},
): BatonDischargeResult {
  const cfg = SECTOR1_WEAPONS.baton.staticDebt as StaticDebtConfig;
  const stacks = state.staticDebtStacks;
  const baseDamage = params.baseDamage ?? SECTOR1_WEAPONS.baton.baseDamage;
  const resistFactor = 1 - Math.max(0, Math.min(75, params.targetShockResistPct ?? 0)) / 100;

  if (stacks <= 0) {
    const rawShock = cfg.heavyDischargeBaseShock * resistFactor;
    const totalShock = (params.targetShockBuildup ?? 0) + rawShock;
    return {
      discharged: false,
      stacksConsumed: 0,
      bonusDamage: 0,
      shockBuildup: Math.round(rawShock * 10) / 10,
      shockTriggered: totalShock >= cfg.shockThreshold,
      stagger: SECTOR1_WEAPONS.baton.combo[2].stagger,
      radius: 0,
    };
  }

  const stackRatio = stacks / cfg.maxStacks;
  const bonusDamage = Math.round(baseDamage * cfg.dischargeDamageMult * stackRatio * 10) / 10;
  const rawShock = (cfg.heavyDischargeBaseShock + stacks * cfg.heavyDischargeShockPerStack) * resistFactor;
  const shockBuildup = Math.round(rawShock * 10) / 10;
  const totalShock = (params.targetShockBuildup ?? 0) + shockBuildup;

  state.staticDebtStacks = 0;
  state.staticDebtCharge = 0;

  return {
    discharged: true,
    stacksConsumed: stacks,
    bonusDamage,
    shockBuildup,
    shockTriggered: totalShock >= cfg.shockThreshold,
    stagger: Math.round(cfg.dischargeStagger * stackRatio),
    radius: cfg.dischargeRadius,
  };
}

export interface RifleStillBonus {
  readonly active: boolean;
  readonly stillSteps: number;
  readonly thresholdSteps: number;
  readonly damageBonusPct: number;
  readonly damageMult: number;
  readonly critMultBonusPct: number;
  readonly critMultScale: number;
}

/**
 * Evaluates the Rail-Rifle stationary bonus: standing still for `>= 30` steps grants a `+50%`
 * stationary bonus to both damage and crit multiplier.
 */
export function computeRifleStillBonus(stillSteps: number): RifleStillBonus {
  const cfg = SECTOR1_WEAPONS.rifle.stillCrit as StillCritConfig;
  const clamped = Math.max(0, Math.floor(stillSteps));
  const active = clamped >= cfg.minStillSteps;
  return {
    active,
    stillSteps: clamped,
    thresholdSteps: cfg.minStillSteps,
    damageBonusPct: active ? cfg.damageBonusPct : 0,
    damageMult: active ? 1 + cfg.damageBonusPct / 100 : 1,
    critMultBonusPct: active ? cfg.critMultBonusPct : 0,
    critMultScale: active ? 1 + cfg.critMultBonusPct / 100 : 1,
  };
}

export interface RifleShotResult {
  readonly stillBonusActive: boolean;
  readonly damageBonusPct: number;
  readonly critMultBonusPct: number;
  readonly baseDamage: number;
  readonly effectiveDamage: number;
  readonly baseCritMult: number;
  readonly effectiveCritMult: number;
  readonly finalDamage: number;
  readonly isCrit: boolean;
}

/** Resolves a Rail-Rifle shot with deterministic still-crit multiplier scaling. */
export function resolveRifleShot(params: {
  readonly baseDamage: number;
  readonly baseCritMult?: number;
  readonly stillSteps: number;
  readonly isCrit?: boolean;
  readonly stillCritPct?: number;
  readonly comboIndex?: 0 | 1 | 2;
}): RifleShotResult {
  const def = SECTOR1_WEAPONS.rifle;
  const stepMult = def.combo[params.comboIndex ?? 0].damageMult;
  const bonus = computeRifleStillBonus(params.stillSteps);
  const baseCritMult = params.baseCritMult ?? PLAYER.critMult;
  const extraStillPct = bonus.active ? (params.stillCritPct ?? 0) / 100 : 0;

  const baseDamage = params.baseDamage * stepMult;
  const effectiveDamage = Math.round(baseDamage * bonus.damageMult * 100) / 100;
  const effectiveCritMult = Math.round((baseCritMult * bonus.critMultScale + extraStillPct) * 1000) / 1000;
  const isCrit = params.isCrit ?? false;
  const finalDamage =
    Math.round((isCrit ? effectiveDamage * effectiveCritMult : effectiveDamage) * 100) / 100;

  return {
    stillBonusActive: bonus.active,
    damageBonusPct: bonus.damageBonusPct,
    critMultBonusPct: bonus.critMultBonusPct,
    baseDamage,
    effectiveDamage,
    baseCritMult,
    effectiveCritMult,
    finalDamage,
    isCrit,
  };
}

export interface ShotgunSpreadResult {
  readonly pointBlank: boolean;
  readonly pelletsHit: number;
  readonly damage: number;
  readonly stagger: number;
}

/** Resolves Pneumatic Cannon pellet spread damage and point-blank stagger bonus. */
export function resolveShotgunSpread(params: {
  readonly baseDamage?: number;
  readonly distance: number;
  readonly pelletsHit?: number;
  readonly comboIndex?: 0 | 1 | 2;
}): ShotgunSpreadResult {
  const def = SECTOR1_WEAPONS.shotgun;
  const pb = def.pointBlank as PointBlankConfig;
  const proj = def.projectile;
  const totalPellets = proj?.count ?? 9;
  const share = proj?.share ?? 0.35;
  const pelletsHit = Math.max(0, Math.min(totalPellets, Math.floor(params.pelletsHit ?? totalPellets)));
  const pointBlank = params.distance <= pb.range;
  const stepDef = def.combo[params.comboIndex ?? 0];
  const base = (params.baseDamage ?? def.baseDamage) * stepDef.damageMult;
  const dmgMult = pointBlank ? linear(1, pb.damageBonusPct / 100, 1) : 1;
  const staggerMult = pointBlank ? linear(1, pb.staggerBonusPct / 100, 1) : 1;
  const perPellet = base * share * dmgMult;
  return {
    pointBlank,
    pelletsHit,
    damage: Math.round(perPellet * pelletsHit * 10) / 10,
    stagger: Math.round(stepDef.stagger * staggerMult * (pelletsHit / totalPellets) * 10) / 10,
  };
}

export interface ProptoolFloodlightResult {
  readonly hit: boolean;
  readonly damage: number;
  readonly blindBuildup: number;
  readonly blinded: boolean;
  readonly blindSteps: number;
  readonly paintRadius: number;
}

/** Resolves a Rigged Floodlight (`proptool`) beam sweep, applying blind buildup and floor paint. */
export function resolveProptoolFloodlight(params: {
  readonly baseDamage?: number;
  readonly distance: number;
  readonly inCone: boolean;
  readonly comboIndex?: 0 | 1 | 2;
  readonly existingBlindBuildup?: number;
}): ProptoolFloodlightResult {
  const def = SECTOR1_WEAPONS.proptool;
  const cfg = def.floodlight as FloodlightConfig;
  const stepDef = def.combo[params.comboIndex ?? 0];
  const inRange = params.inCone && params.distance <= stepDef.range;
  if (!inRange) {
    return {
      hit: false,
      damage: 0,
      blindBuildup: 0,
      blinded: false,
      blindSteps: 0,
      paintRadius: 0,
    };
  }
  const blindBuildup = stepDef.ailmentBuildup.blind ?? cfg.blindBuildup;
  const totalBlind = (params.existingBlindBuildup ?? 0) + blindBuildup;
  const blinded = totalBlind >= cfg.blindThreshold;
  return {
    hit: true,
    damage: Math.round((params.baseDamage ?? def.baseDamage) * stepDef.damageMult * 10) / 10,
    blindBuildup,
    blinded,
    blindSteps: blinded ? cfg.blindSteps : 0,
    paintRadius: cfg.paintRadius,
  };
}
