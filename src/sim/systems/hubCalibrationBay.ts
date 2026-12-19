import type { Actions } from '../actions';
import type { Sim } from '../sim';
import { Health, Inventory, Player, Position, Run } from '../traits';

export const CALIBRATION_FIXED_STEP_S = 1 / 60;
export const CALIBRATION_BAY_HP_FLOOR = 1;
export const CRIT_SWITCH_COOLDOWN_STEPS = 15;

export const AILMENT_KINDS = ['burn', 'poison', 'shock'] as const;
export type AilmentKind = (typeof AILMENT_KINDS)[number];

export const HAZARD_PAD_KINDS = ['thermal_coil', 'coolant_leak', 'arc_plate'] as const;
export type HazardPadKind = (typeof HAZARD_PAD_KINDS)[number];

export const SURVIVAL_PASSIVE_IDS = [
  'emergency_capacitor',
  'reactive_carapace',
  'evade_phase',
  'kinetic_siphon',
] as const;
export type SurvivalPassiveId = (typeof SURVIVAL_PASSIVE_IDS)[number];

export type SkillSlotNumber = 1 | 2 | 3 | 4;

export interface CalibrationAilmentDef {
  readonly id: AilmentKind;
  readonly padId: HazardPadKind;
  readonly label: string;
  readonly threshold: number;
  readonly buildupPerStep: number;
  readonly decayPerStep: number;
  readonly decayDelaySteps: number;
  readonly durationSteps: number;
  readonly maxStacks: number;
  readonly tickIntervalSteps: number;
  readonly dotPerStack: number;
  readonly energyDrainPerStack: number;
  readonly damageAmpPerStackPct: number;
  readonly immunitySteps: number;
  readonly glowColorHex: number;
}

export const CALIBRATION_AILMENT_DEFS: Readonly<Record<AilmentKind, CalibrationAilmentDef>> = {
  burn: {
    id: 'burn',
    padId: 'thermal_coil',
    label: 'BURN',
    threshold: 100,
    buildupPerStep: 5,
    decayPerStep: 1.5,
    decayDelaySteps: 30,
    durationSteps: 240,
    maxStacks: 3,
    tickIntervalSteps: 20,
    dotPerStack: 4,
    energyDrainPerStack: 0,
    damageAmpPerStackPct: 0,
    immunitySteps: 60,
    glowColorHex: 0xff5a1f,
  },
  poison: {
    id: 'poison',
    padId: 'coolant_leak',
    label: 'POISON',
    threshold: 100,
    buildupPerStep: 4,
    decayPerStep: 1.25,
    decayDelaySteps: 45,
    durationSteps: 300,
    maxStacks: 3,
    tickIntervalSteps: 30,
    dotPerStack: 3,
    energyDrainPerStack: 0,
    damageAmpPerStackPct: 0,
    immunitySteps: 60,
    glowColorHex: 0x4dff6b,
  },
  shock: {
    id: 'shock',
    padId: 'arc_plate',
    label: 'SHOCK',
    threshold: 100,
    buildupPerStep: 6,
    decayPerStep: 2,
    decayDelaySteps: 25,
    durationSteps: 180,
    maxStacks: 3,
    tickIntervalSteps: 30,
    dotPerStack: 0,
    energyDrainPerStack: 4,
    damageAmpPerStackPct: 20,
    immunitySteps: 60,
    glowColorHex: 0x38d9ff,
  },
} as const;

export const HAZARD_PAD_AILMENT: Readonly<Record<HazardPadKind, AilmentKind>> = {
  thermal_coil: 'burn',
  coolant_leak: 'poison',
  arc_plate: 'shock',
} as const;

export const HAZARD_PAD_LABELS: Readonly<Record<HazardPadKind, string>> = {
  thermal_coil: 'THERMAL COIL',
  coolant_leak: 'COOLANT LEAK',
  arc_plate: 'ARC PLATE',
} as const;

export interface PadBounds {
  readonly x: number;
  readonly z: number;
  readonly halfExtentX: number;
  readonly halfExtentZ: number;
}

export interface CalibrationLayoutInput {
  readonly pads?: Partial<Record<HazardPadKind, Partial<PadBounds>>>;
  readonly critSwitch?: Partial<PadBounds>;
  readonly resetPad?: Partial<PadBounds>;
}

/** Default open-floor positions inside Outpost-04 (`projection_sanctuary`). */
export const DEFAULT_CALIBRATION_LAYOUT: {
  readonly pads: Readonly<Record<HazardPadKind, PadBounds>>;
  readonly critSwitch: PadBounds;
  readonly resetPad: PadBounds;
} = {
  pads: {
    thermal_coil: { x: 32, z: 14.5, halfExtentX: 1.1, halfExtentZ: 1.1 },
    coolant_leak: { x: 34.5, z: 14.5, halfExtentX: 1.1, halfExtentZ: 1.1 },
    arc_plate: { x: 37, z: 14.5, halfExtentX: 1.1, halfExtentZ: 1.1 },
  },
  critSwitch: { x: 32, z: 19.5, halfExtentX: 1.1, halfExtentZ: 1.1 },
  resetPad: { x: 35.5, z: 19.5, halfExtentX: 1.25, halfExtentZ: 1.25 },
} as const;

export const SURVIVAL_PASSIVE_TUNING = {
  emergencyCapacitorCooldownSteps: 2700,
  emergencyCapacitorShieldShare: 0.35,
  emergencyCapacitorShieldSteps: 120,
  emergencyCapacitorHpClampShare: 0.15,
  reactiveCarapaceMaxStacks: 5,
  reactiveCarapaceDrPerStackPct: 7,
  reactiveCarapaceDurationSteps: 240,
  evadePhaseDurationSteps: 90,
  evadePhaseDrPct: 30,
  kineticSiphonHpPulse: 8,
  kineticSiphonShieldPulse: 10,
} as const;

export interface HazardPadState extends PadBounds {
  id: HazardPadKind;
  ailment: AilmentKind;
  label: string;
  enabled: boolean;
  playerOnPad: boolean;
  glowIntensity: number;
  buildupTicksApplied: number;
}

export interface CritSwitchState extends PadBounds {
  id: 'simulate_crit_switch';
  label: string;
  playerOnSwitch: boolean;
  cooldownSteps: number;
  triggerCount: number;
  glowIntensity: number;
}

export interface ResetPadState extends PadBounds {
  id: 'energy_cooldown_reset_pad';
  label: string;
  playerOnPad: boolean;
  resetCount: number;
  glowIntensity: number;
}

export interface AilmentState {
  id: AilmentKind;
  active: boolean;
  buildup: number;
  threshold: number;
  stacks: number;
  remainingSteps: number;
  tickTimerSteps: number;
  decayDelaySteps: number;
  immunitySteps: number;
  glowIntensity: number;
  glowColorHex: number;
}

export interface CalibrationPassiveState {
  unlocked: Record<SurvivalPassiveId, boolean>;
  capacitorShield: number;
  capacitorShieldMax: number;
  capacitorShieldSteps: number;
  carapaceStacks: number;
  carapaceSteps: number;
  carapaceDrPct: number;
  evadePhaseSteps: number;
  evadeDeflectReady: boolean;
  siphonCharges: number;
  cooldowns: Record<SurvivalPassiveId, number>;
  lastProcTick: number;
}

export interface SkillSlotState {
  slot: SkillSlotNumber;
  skillId: string | null;
  cooldownSteps: number;
  maxCooldownSteps: number;
  charges: number;
  maxCharges: number;
  energyCost: number;
}

export interface CalibrationPlayerState {
  x: number;
  z: number;
  hp: number;
  hpMax: number;
  energy: number;
  energyMax: number;
  dodgeCooldown: number;
  dead: boolean;
}

export type CalibrationBayEvent =
  | { type: 'padToggle'; padId: HazardPadKind; enabled: boolean }
  | { type: 'ailmentApply'; ailment: AilmentKind; stacks: number; padId: HazardPadKind }
  | {
      type: 'ailmentTick';
      ailment: AilmentKind;
      stacks: number;
      damage: number;
      energyDrain: number;
      hpAfter: number;
      clampedAtFloor: boolean;
    }
  | { type: 'ailmentCleanse'; ailment: AilmentKind; reason: 'dodge' | 'stim' | 'reset' }
  | { type: 'ailmentExpire'; ailment: AilmentKind }
  | {
      type: 'passiveProc';
      passiveId: SurvivalPassiveId;
      phase: 'proc' | 'deflect' | 'cheatDeath';
      value: number;
      cooldownSteps: number;
      simulated: true;
    }
  | {
      type: 'simulateCriticalHit';
      simulatedDamage: number;
      hpBefore: number;
      hpAfter: number;
      triggeredPassives: readonly SurvivalPassiveId[];
    }
  | {
      type: 'calibrationReset';
      slotsReset: readonly SkillSlotNumber[];
      energyRestored: number;
    }
  | { type: 'skillCast'; slot: SkillSlotNumber; skillId: string; energySpent: number; cooldownSteps: number }
  | { type: 'skillReady'; slot: SkillSlotNumber; skillId: string };

export interface HubCalibrationBayOptions {
  readonly layout?: CalibrationLayoutInput;
  readonly player?: Partial<Omit<CalibrationPlayerState, 'dead'>>;
  readonly unlockedPassives?: Partial<Record<SurvivalPassiveId, boolean>>;
  readonly skills?: readonly Partial<Omit<SkillSlotState, 'slot'>>[];
  readonly enabledPads?: Partial<Record<HazardPadKind, boolean>>;
}

export interface HubCalibrationBay {
  tick: number;
  pads: Record<HazardPadKind, HazardPadState>;
  critSwitch: CritSwitchState;
  resetPad: ResetPadState;
  ailments: Record<AilmentKind, AilmentState>;
  passives: CalibrationPassiveState;
  skills: [SkillSlotState, SkillSlotState, SkillSlotState, SkillSlotState];
  player: CalibrationPlayerState;
  events: CalibrationBayEvent[];
}

export interface CalibrationStepInput {
  readonly x?: number;
  readonly z?: number;
  readonly hp?: number;
  readonly hpMax?: number;
  readonly energy?: number;
  readonly energyMax?: number;
  readonly dodgeCooldown?: number;
  readonly dodge?: boolean;
  readonly useStim?: boolean;
  readonly applyStimHeal?: boolean;
  readonly interact?: boolean;
  readonly simulateCriticalHit?: boolean;
}

export interface CalibrationResetResult {
  readonly slotsReset: readonly SkillSlotNumber[];
  readonly energyRestored: number;
  readonly dodgeCooldownCleared: boolean;
  readonly passiveCooldownsCleared: boolean;
}

export interface SimulateCritResult {
  readonly simulatedDamage: number;
  readonly hpBefore: number;
  readonly hpAfter: number;
  readonly triggeredPassives: readonly SurvivalPassiveId[];
}

export interface HubCalibrationBaySnapshot {
  readonly tick: number;
  readonly elapsedS: number;
  readonly player: Readonly<CalibrationPlayerState>;
  readonly pads: Readonly<Record<HazardPadKind, Readonly<HazardPadState>>>;
  readonly critSwitch: Readonly<CritSwitchState>;
  readonly resetPad: Readonly<ResetPadState>;
  readonly ailments: Readonly<Record<AilmentKind, Readonly<AilmentState>>>;
  readonly passives: Readonly<{
    unlocked: Readonly<Record<SurvivalPassiveId, boolean>>;
    capacitorShield: number;
    capacitorShieldMax: number;
    capacitorShieldSteps: number;
    carapaceStacks: number;
    carapaceSteps: number;
    carapaceDrPct: number;
    evadePhaseSteps: number;
    evadeDeflectReady: boolean;
    siphonCharges: number;
    cooldowns: Readonly<Record<SurvivalPassiveId, number>>;
    lastProcTick: number;
  }>;
  readonly skills: readonly [
    Readonly<SkillSlotState>,
    Readonly<SkillSlotState>,
    Readonly<SkillSlotState>,
    Readonly<SkillSlotState>,
  ];
  readonly indicators: Readonly<{
    activeGlowHex: number | null;
    activeGlowIntensity: number;
    electricArcActive: boolean;
    poisonAuraActive: boolean;
    burnFlameActive: boolean;
  }>;
  readonly events: readonly CalibrationBayEvent[];
}

const DEFAULT_CALIBRATION_SKILLS: readonly Omit<SkillSlotState, 'slot'>[] = [
  {
    skillId: 'arc_discharge',
    cooldownSteps: 0,
    maxCooldownSteps: 180,
    charges: 1,
    maxCharges: 1,
    energyCost: 20,
  },
  {
    skillId: 'thermal_vent',
    cooldownSteps: 0,
    maxCooldownSteps: 240,
    charges: 2,
    maxCharges: 2,
    energyCost: 25,
  },
  {
    skillId: 'phase_barrier',
    cooldownSteps: 0,
    maxCooldownSteps: 300,
    charges: 1,
    maxCharges: 1,
    energyCost: 30,
  },
  {
    skillId: 'kinetic_surge',
    cooldownSteps: 0,
    maxCooldownSteps: 360,
    charges: 1,
    maxCharges: 1,
    energyCost: 35,
  },
];

function mergeBounds(defaults: PadBounds, override?: Partial<PadBounds>): PadBounds {
  return {
    x: override?.x ?? defaults.x,
    z: override?.z ?? defaults.z,
    halfExtentX: override?.halfExtentX ?? defaults.halfExtentX,
    halfExtentZ: override?.halfExtentZ ?? defaults.halfExtentZ,
  };
}

export function isInsideCalibrationPad(px: number, pz: number, pad: PadBounds): boolean {
  return Math.abs(px - pad.x) <= pad.halfExtentX && Math.abs(pz - pad.z) <= pad.halfExtentZ;
}

function makeAilmentState(kind: AilmentKind): AilmentState {
  const def = CALIBRATION_AILMENT_DEFS[kind];
  return {
    id: kind,
    active: false,
    buildup: 0,
    threshold: def.threshold,
    stacks: 0,
    remainingSteps: 0,
    tickTimerSteps: 0,
    decayDelaySteps: 0,
    immunitySteps: 0,
    glowIntensity: 0,
    glowColorHex: def.glowColorHex,
  };
}

function makeSkillSlot(
  slot: SkillSlotNumber,
  override?: Partial<Omit<SkillSlotState, 'slot'>>,
): SkillSlotState {
  const base = DEFAULT_CALIBRATION_SKILLS[slot - 1] ?? DEFAULT_CALIBRATION_SKILLS[0];
  const maxCharges = Math.max(1, override?.maxCharges ?? base?.maxCharges ?? 1);
  return {
    slot,
    skillId: override?.skillId !== undefined ? override.skillId : (base?.skillId ?? null),
    cooldownSteps: Math.max(0, override?.cooldownSteps ?? base?.cooldownSteps ?? 0),
    maxCooldownSteps: Math.max(1, override?.maxCooldownSteps ?? base?.maxCooldownSteps ?? 180),
    charges: Math.min(maxCharges, Math.max(0, override?.charges ?? maxCharges)),
    maxCharges,
    energyCost: Math.max(0, override?.energyCost ?? base?.energyCost ?? 20),
  };
}

/**
 * Creates a deterministic pure-simulation Outpost-04 Ailment & Skill Calibration Rig.
 */
export function createHubCalibrationBay(options: HubCalibrationBayOptions = {}): HubCalibrationBay {
  const hpMax = Math.max(CALIBRATION_BAY_HP_FLOOR, options.player?.hpMax ?? 100);
  const hp = Math.min(hpMax, Math.max(CALIBRATION_BAY_HP_FLOOR, options.player?.hp ?? hpMax));
  const energyMax = Math.max(1, options.player?.energyMax ?? 100);
  const energy = Math.min(energyMax, Math.max(0, options.player?.energy ?? energyMax));

  const pads: Record<HazardPadKind, HazardPadState> = {
    thermal_coil: {
      id: 'thermal_coil',
      ailment: 'burn',
      label: HAZARD_PAD_LABELS.thermal_coil,
      ...mergeBounds(DEFAULT_CALIBRATION_LAYOUT.pads.thermal_coil, options.layout?.pads?.thermal_coil),
      enabled: options.enabledPads?.thermal_coil ?? true,
      playerOnPad: false,
      glowIntensity: options.enabledPads?.thermal_coil === false ? 0 : 0.35,
      buildupTicksApplied: 0,
    },
    coolant_leak: {
      id: 'coolant_leak',
      ailment: 'poison',
      label: HAZARD_PAD_LABELS.coolant_leak,
      ...mergeBounds(DEFAULT_CALIBRATION_LAYOUT.pads.coolant_leak, options.layout?.pads?.coolant_leak),
      enabled: options.enabledPads?.coolant_leak ?? true,
      playerOnPad: false,
      glowIntensity: options.enabledPads?.coolant_leak === false ? 0 : 0.35,
      buildupTicksApplied: 0,
    },
    arc_plate: {
      id: 'arc_plate',
      ailment: 'shock',
      label: HAZARD_PAD_LABELS.arc_plate,
      ...mergeBounds(DEFAULT_CALIBRATION_LAYOUT.pads.arc_plate, options.layout?.pads?.arc_plate),
      enabled: options.enabledPads?.arc_plate ?? true,
      playerOnPad: false,
      glowIntensity: options.enabledPads?.arc_plate === false ? 0 : 0.35,
      buildupTicksApplied: 0,
    },
  };

  const critBounds = mergeBounds(DEFAULT_CALIBRATION_LAYOUT.critSwitch, options.layout?.critSwitch);
  const resetBounds = mergeBounds(DEFAULT_CALIBRATION_LAYOUT.resetPad, options.layout?.resetPad);

  const skills: [SkillSlotState, SkillSlotState, SkillSlotState, SkillSlotState] = [
    makeSkillSlot(1, options.skills?.[0]),
    makeSkillSlot(2, options.skills?.[1]),
    makeSkillSlot(3, options.skills?.[2]),
    makeSkillSlot(4, options.skills?.[3]),
  ];

  const capacitorShieldMax = Math.round(hpMax * SURVIVAL_PASSIVE_TUNING.emergencyCapacitorShieldShare);

  return {
    tick: 0,
    pads,
    critSwitch: {
      id: 'simulate_crit_switch',
      label: 'SIMULATE CRITICAL HIT',
      ...critBounds,
      playerOnSwitch: false,
      cooldownSteps: 0,
      triggerCount: 0,
      glowIntensity: 0.35,
    },
    resetPad: {
      id: 'energy_cooldown_reset_pad',
      label: 'ENERGY & COOLDOWN RESET',
      ...resetBounds,
      playerOnPad: false,
      resetCount: 0,
      glowIntensity: 0.4,
    },
    ailments: {
      burn: makeAilmentState('burn'),
      poison: makeAilmentState('poison'),
      shock: makeAilmentState('shock'),
    },
    passives: {
      unlocked: {
        emergency_capacitor: options.unlockedPassives?.emergency_capacitor ?? true,
        reactive_carapace: options.unlockedPassives?.reactive_carapace ?? true,
        evade_phase: options.unlockedPassives?.evade_phase ?? true,
        kinetic_siphon: options.unlockedPassives?.kinetic_siphon ?? true,
      },
      capacitorShield: 0,
      capacitorShieldMax,
      capacitorShieldSteps: 0,
      carapaceStacks: 0,
      carapaceSteps: 0,
      carapaceDrPct: 0,
      evadePhaseSteps: 0,
      evadeDeflectReady: false,
      siphonCharges: 0,
      cooldowns: {
        emergency_capacitor: 0,
        reactive_carapace: 0,
        evade_phase: 0,
        kinetic_siphon: 0,
      },
      lastProcTick: -1,
    },
    skills,
    player: {
      x: options.player?.x ?? 23.5,
      z: options.player?.z ?? 17.5,
      hp,
      hpMax,
      energy,
      energyMax,
      dodgeCooldown: Math.max(0, options.player?.dodgeCooldown ?? 0),
      dead: false,
    },
    events: [],
  };
}

/**
 * Toggles an industrial hazard pad on/off or sets an explicit enabled state.
 */
export function toggleHazardPad(bay: HubCalibrationBay, padId: HazardPadKind, enabled?: boolean): boolean {
  const pad = bay.pads[padId];
  const next = enabled !== undefined ? enabled : !pad.enabled;
  pad.enabled = next;
  if (!next) {
    pad.playerOnPad = false;
    pad.glowIntensity = 0;
  } else {
    pad.glowIntensity = isInsideCalibrationPad(bay.player.x, bay.player.z, pad) ? 1 : 0.35;
  }
  bay.events.push({ type: 'padToggle', padId, enabled: next });
  return next;
}

/**
 * Enables or disables an individual survival passive chip on the calibration rig.
 */
export function setCalibrationPassiveUnlocked(
  bay: HubCalibrationBay,
  passiveId: SurvivalPassiveId,
  unlocked: boolean,
): void {
  bay.passives.unlocked[passiveId] = unlocked;
}

/**
 * Casts an item-granted active skill in slot 1..4 for calibration testing.
 */
export function castCalibrationSkill(bay: HubCalibrationBay, slot: SkillSlotNumber): boolean {
  const entry = bay.skills[slot - 1];
  if (!entry?.skillId) return false;
  if (entry.charges <= 0 || bay.player.energy < entry.energyCost) return false;
  if (entry.maxCharges === 1 && entry.cooldownSteps > 0) return false;

  bay.player.energy -= entry.energyCost;
  entry.charges -= 1;
  if (entry.cooldownSteps === 0) {
    entry.cooldownSteps = entry.maxCooldownSteps;
  }
  bay.events.push({
    type: 'skillCast',
    slot,
    skillId: entry.skillId,
    energySpent: entry.energyCost,
    cooldownSteps: entry.cooldownSteps,
  });
  return true;
}

/**
 * Immediately resets all active skill cooldowns (`1-2-3-4`), restores charges and full energy,
 * and clears calibration passive/dodge cooldowns when requested.
 */
export function resetSkillsAndEnergy(
  bay: HubCalibrationBay,
  options: { readonly resetPassives?: boolean; readonly emitEvent?: boolean } = {},
): CalibrationResetResult {
  const slotsReset: SkillSlotNumber[] = [];
  for (const slotState of bay.skills) {
    slotState.cooldownSteps = 0;
    slotState.charges = slotState.maxCharges;
    slotsReset.push(slotState.slot);
  }
  bay.player.energy = bay.player.energyMax;
  const dodgeCooldownCleared = bay.player.dodgeCooldown > 0;
  bay.player.dodgeCooldown = 0;

  let passiveCooldownsCleared = false;
  if (options.resetPassives !== false) {
    for (const pid of SURVIVAL_PASSIVE_IDS) {
      if (bay.passives.cooldowns[pid] > 0) passiveCooldownsCleared = true;
      bay.passives.cooldowns[pid] = 0;
    }
  }

  bay.resetPad.resetCount += 1;
  if (options.emitEvent !== false) {
    bay.events.push({
      type: 'calibrationReset',
      slotsReset,
      energyRestored: bay.player.energyMax,
    });
  }

  return {
    slotsReset,
    energyRestored: bay.player.energyMax,
    dodgeCooldownCleared,
    passiveCooldownsCleared,
  };
}

/**
 * Safely simulates a critical hit against K-04 to evaluate survival passive chips
 * (*Emergency Capacitor*, *Reactive Carapace*, *Evade Phase*, *Kinetic Siphon*)
 * without causing permanent HP loss or death.
 */
export function triggerSimulateCriticalHit(
  bay: HubCalibrationBay,
  options: {
    readonly simulatedDamage?: number;
    readonly passives?: readonly SurvivalPassiveId[];
  } = {},
): SimulateCritResult {
  const hpBefore = Math.max(CALIBRATION_BAY_HP_FLOOR, bay.player.hp);
  const simulatedDamage = Math.max(
    1,
    options.simulatedDamage ?? Math.max(40, Math.round(bay.player.hpMax * 0.6)),
  );
  const candidates = options.passives ?? SURVIVAL_PASSIVE_IDS;
  const triggeredPassives: SurvivalPassiveId[] = [];
  const p = bay.passives;

  bay.critSwitch.triggerCount += 1;

  for (const pid of candidates) {
    if (!p.unlocked[pid]) continue;

    if (pid === 'emergency_capacitor') {
      if (p.cooldowns.emergency_capacitor === 0) {
        p.capacitorShieldMax = Math.max(
          1,
          Math.round(bay.player.hpMax * SURVIVAL_PASSIVE_TUNING.emergencyCapacitorShieldShare),
        );
        p.capacitorShield = p.capacitorShieldMax;
        p.capacitorShieldSteps = SURVIVAL_PASSIVE_TUNING.emergencyCapacitorShieldSteps;
        p.cooldowns.emergency_capacitor = SURVIVAL_PASSIVE_TUNING.emergencyCapacitorCooldownSteps;
        p.lastProcTick = bay.tick;
        triggeredPassives.push('emergency_capacitor');
        bay.events.push({
          type: 'passiveProc',
          passiveId: 'emergency_capacitor',
          phase: 'cheatDeath',
          value: p.capacitorShield,
          cooldownSteps: p.cooldowns.emergency_capacitor,
          simulated: true,
        });
      }
      continue;
    }

    if (pid === 'reactive_carapace') {
      p.carapaceStacks = Math.min(SURVIVAL_PASSIVE_TUNING.reactiveCarapaceMaxStacks, p.carapaceStacks + 1);
      p.carapaceSteps = SURVIVAL_PASSIVE_TUNING.reactiveCarapaceDurationSteps;
      p.carapaceDrPct = p.carapaceStacks * SURVIVAL_PASSIVE_TUNING.reactiveCarapaceDrPerStackPct;
      p.lastProcTick = bay.tick;
      triggeredPassives.push('reactive_carapace');
      bay.events.push({
        type: 'passiveProc',
        passiveId: 'reactive_carapace',
        phase: 'proc',
        value: p.carapaceDrPct,
        cooldownSteps: 0,
        simulated: true,
      });
      continue;
    }

    if (pid === 'evade_phase') {
      p.evadePhaseSteps = SURVIVAL_PASSIVE_TUNING.evadePhaseDurationSteps;
      p.evadeDeflectReady = false;
      p.lastProcTick = bay.tick;
      triggeredPassives.push('evade_phase');
      bay.events.push({
        type: 'passiveProc',
        passiveId: 'evade_phase',
        phase: 'deflect',
        value: SURVIVAL_PASSIVE_TUNING.evadePhaseDrPct,
        cooldownSteps: 0,
        simulated: true,
      });
      continue;
    }

    if (pid === 'kinetic_siphon') {
      p.siphonCharges += 1;
      if (p.capacitorShieldMax <= 0) {
        p.capacitorShieldMax = Math.max(
          1,
          Math.round(bay.player.hpMax * SURVIVAL_PASSIVE_TUNING.emergencyCapacitorShieldShare),
        );
      }
      p.capacitorShield = Math.min(
        p.capacitorShieldMax,
        p.capacitorShield + SURVIVAL_PASSIVE_TUNING.kineticSiphonShieldPulse,
      );
      if (p.capacitorShield > 0 && p.capacitorShieldSteps <= 0) {
        p.capacitorShieldSteps = SURVIVAL_PASSIVE_TUNING.emergencyCapacitorShieldSteps;
      }
      p.lastProcTick = bay.tick;
      triggeredPassives.push('kinetic_siphon');
      bay.events.push({
        type: 'passiveProc',
        passiveId: 'kinetic_siphon',
        phase: 'proc',
        value: SURVIVAL_PASSIVE_TUNING.kineticSiphonHpPulse,
        cooldownSteps: 0,
        simulated: true,
      });
    }
  }

  // Strictly guarantee zero permanent HP loss and zero death trigger.
  bay.player.hp = hpBefore;
  bay.player.dead = false;

  bay.events.push({
    type: 'simulateCriticalHit',
    simulatedDamage,
    hpBefore,
    hpAfter: bay.player.hp,
    triggeredPassives,
  });

  return {
    simulatedDamage,
    hpBefore,
    hpAfter: bay.player.hp,
    triggeredPassives,
  };
}

function extinguishBurn(bay: HubCalibrationBay, reason: 'dodge' | 'reset'): boolean {
  const burn = bay.ailments.burn;
  if (!burn.active && burn.buildup <= 0) return false;
  burn.active = false;
  burn.buildup = 0;
  burn.stacks = 0;
  burn.remainingSteps = 0;
  burn.tickTimerSteps = 0;
  burn.decayDelaySteps = 0;
  burn.glowIntensity = 0;
  bay.events.push({ type: 'ailmentCleanse', ailment: 'burn', reason });
  return true;
}

function cleansePoison(bay: HubCalibrationBay, reason: 'stim' | 'reset'): boolean {
  const poison = bay.ailments.poison;
  if (!poison.active && poison.buildup <= 0) return false;
  poison.active = false;
  poison.buildup = 0;
  poison.stacks = 0;
  poison.remainingSteps = 0;
  poison.tickTimerSteps = 0;
  poison.decayDelaySteps = 0;
  poison.immunitySteps = CALIBRATION_AILMENT_DEFS.poison.immunitySteps;
  poison.glowIntensity = 0;
  bay.events.push({ type: 'ailmentCleanse', ailment: 'poison', reason });
  return true;
}

function computeAilmentGlow(state: AilmentState): number {
  if (state.active) {
    return Math.min(1, 0.55 + 0.15 * state.stacks);
  }
  if (state.buildup > 0) {
    return Math.min(0.5, (state.buildup / state.threshold) * 0.5);
  }
  return 0;
}

function stepSingleCalibrationTick(bay: HubCalibrationBay, input: CalibrationStepInput): void {
  bay.events.length = 0;
  bay.tick += 1;

  if (input.x !== undefined) bay.player.x = input.x;
  if (input.z !== undefined) bay.player.z = input.z;
  if (input.hpMax !== undefined) bay.player.hpMax = Math.max(CALIBRATION_BAY_HP_FLOOR, input.hpMax);
  if (input.hp !== undefined) {
    bay.player.hp = Math.min(bay.player.hpMax, Math.max(CALIBRATION_BAY_HP_FLOOR, input.hp));
  }
  if (input.energyMax !== undefined) bay.player.energyMax = Math.max(1, input.energyMax);
  if (input.energy !== undefined) {
    bay.player.energy = Math.min(bay.player.energyMax, Math.max(0, input.energy));
  }
  if (input.dodgeCooldown !== undefined) {
    bay.player.dodgeCooldown = Math.max(0, input.dodgeCooldown);
  } else if (bay.player.dodgeCooldown > 0) {
    bay.player.dodgeCooldown -= 1;
  }

  // Advance skill cooldowns.
  for (const slotState of bay.skills) {
    if (slotState.cooldownSteps > 0) {
      slotState.cooldownSteps -= 1;
      if (slotState.cooldownSteps === 0) {
        if (slotState.charges < slotState.maxCharges) {
          slotState.charges += 1;
          if (slotState.charges < slotState.maxCharges) {
            slotState.cooldownSteps = slotState.maxCooldownSteps;
          }
        }
        if (slotState.skillId) {
          bay.events.push({ type: 'skillReady', slot: slotState.slot, skillId: slotState.skillId });
        }
      }
    }
  }

  // Advance passive timers and cooldowns.
  const passives = bay.passives;
  if (passives.capacitorShieldSteps > 0) {
    passives.capacitorShieldSteps -= 1;
    if (passives.capacitorShieldSteps === 0) passives.capacitorShield = 0;
  }
  if (passives.carapaceSteps > 0) {
    passives.carapaceSteps -= 1;
    if (passives.carapaceSteps === 0) {
      passives.carapaceStacks = 0;
      passives.carapaceDrPct = 0;
    }
  }
  if (passives.evadePhaseSteps > 0) {
    passives.evadePhaseSteps -= 1;
    if (passives.evadePhaseSteps === 0) passives.evadeDeflectReady = false;
  }
  for (const pid of SURVIVAL_PASSIVE_IDS) {
    if (passives.cooldowns[pid] > 0) passives.cooldowns[pid] -= 1;
  }
  if (bay.critSwitch.cooldownSteps > 0) bay.critSwitch.cooldownSteps -= 1;
  for (const kind of AILMENT_KINDS) {
    if (bay.ailments[kind].immunitySteps > 0) bay.ailments[kind].immunitySteps -= 1;
  }

  // Counterplay actions: dodge extinguishes burn, stim cleanses poison.
  if (input.dodge) {
    extinguishBurn(bay, 'dodge');
  }
  if (input.useStim) {
    cleansePoison(bay, 'stim');
    if (input.applyStimHeal !== false) {
      bay.player.hp = Math.min(bay.player.hpMax, bay.player.hp + Math.round(bay.player.hpMax * 0.45));
    }
  }

  // Track which ailments received fresh buildup this tick so decay waits properly.
  const touchedThisTick: Record<AilmentKind, boolean> = { burn: false, poison: false, shock: false };

  // Evaluate hazard pad intersections & apply safe ailment buildup.
  for (const padId of HAZARD_PAD_KINDS) {
    const pad = bay.pads[padId];
    const onPad = pad.enabled && isInsideCalibrationPad(bay.player.x, bay.player.z, pad);
    pad.playerOnPad = onPad;
    pad.glowIntensity = pad.enabled ? (onPad ? 1 : 0.35) : 0;

    if (!onPad) continue;

    const ailment = bay.ailments[pad.ailment];
    const def = CALIBRATION_AILMENT_DEFS[pad.ailment];
    if (ailment.immunitySteps > 0) continue;

    touchedThisTick[pad.ailment] = true;
    pad.buildupTicksApplied += 1;
    ailment.decayDelaySteps = def.decayDelaySteps;
    ailment.buildup += def.buildupPerStep;

    if (ailment.buildup >= ailment.threshold) {
      ailment.buildup = Math.max(0, ailment.buildup - ailment.threshold);
      const wasActive = ailment.active;
      ailment.active = true;
      ailment.stacks = Math.min(def.maxStacks, ailment.stacks + 1);
      ailment.remainingSteps = def.durationSteps;
      if (!wasActive) {
        ailment.tickTimerSteps = def.tickIntervalSteps;
      }
      bay.events.push({
        type: 'ailmentApply',
        ailment: pad.ailment,
        stacks: ailment.stacks,
        padId: pad.id,
      });
    }
  }

  // Advance active ailments, DoT/shock ticks (with strict HP >= 1 floor), and decay.
  for (const kind of AILMENT_KINDS) {
    const ailment = bay.ailments[kind];
    const def = CALIBRATION_AILMENT_DEFS[kind];

    if (ailment.active) {
      ailment.remainingSteps -= 1;
      ailment.tickTimerSteps -= 1;

      if (ailment.tickTimerSteps <= 0) {
        ailment.tickTimerSteps = def.tickIntervalSteps;

        let appliedDamage = 0;
        if (def.dotPerStack > 0) {
          const rawDot = def.dotPerStack * ailment.stacks;
          const nextHp = Math.max(CALIBRATION_BAY_HP_FLOOR, bay.player.hp - rawDot);
          appliedDamage = Math.max(0, bay.player.hp - nextHp);
          bay.player.hp = nextHp;
        }

        let energyDrain = 0;
        if (def.energyDrainPerStack > 0) {
          const rawDrain = def.energyDrainPerStack * ailment.stacks;
          const nextEnergy = Math.max(0, bay.player.energy - rawDrain);
          energyDrain = Math.max(0, bay.player.energy - nextEnergy);
          bay.player.energy = nextEnergy;
        }

        bay.events.push({
          type: 'ailmentTick',
          ailment: kind,
          stacks: ailment.stacks,
          damage: appliedDamage,
          energyDrain,
          hpAfter: bay.player.hp,
          clampedAtFloor: bay.player.hp === CALIBRATION_BAY_HP_FLOOR,
        });
      }

      if (ailment.remainingSteps <= 0) {
        ailment.active = false;
        ailment.stacks = 0;
        ailment.remainingSteps = 0;
        ailment.tickTimerSteps = 0;
        ailment.immunitySteps = def.immunitySteps;
        bay.events.push({ type: 'ailmentExpire', ailment: kind });
      }
    } else if (!touchedThisTick[kind] && ailment.buildup > 0) {
      if (ailment.decayDelaySteps > 0) {
        ailment.decayDelaySteps -= 1;
      } else {
        ailment.buildup = Math.max(0, ailment.buildup - def.decayPerStep);
      }
    }

    ailment.glowIntensity = computeAilmentGlow(ailment);
  }

  // Evaluate Simulate Critical Hit switch.
  const onSwitch = isInsideCalibrationPad(bay.player.x, bay.player.z, bay.critSwitch);
  bay.critSwitch.playerOnSwitch = onSwitch;
  if (input.simulateCriticalHit || (onSwitch && input.interact && bay.critSwitch.cooldownSteps === 0)) {
    triggerSimulateCriticalHit(bay);
    bay.critSwitch.cooldownSteps = CRIT_SWITCH_COOLDOWN_STEPS;
  }
  bay.critSwitch.glowIntensity = onSwitch ? 1 : 0.35;

  // Evaluate Instant Energy & Cooldown Reset pad.
  const wasOnReset = bay.resetPad.playerOnPad;
  const onReset = isInsideCalibrationPad(bay.player.x, bay.player.z, bay.resetPad);
  bay.resetPad.playerOnPad = onReset;
  if (onReset) {
    const needsReset =
      bay.player.energy < bay.player.energyMax ||
      bay.player.dodgeCooldown > 0 ||
      bay.skills.some((s) => s.cooldownSteps > 0 || s.charges < s.maxCharges) ||
      SURVIVAL_PASSIVE_IDS.some((pid) => bay.passives.cooldowns[pid] > 0);
    resetSkillsAndEnergy(bay, { emitEvent: !wasOnReset || needsReset });
  }
  bay.resetPad.glowIntensity = onReset ? 1 : 0.4;

  // Enforce non-lethal floor invariant.
  bay.player.hp = Math.max(CALIBRATION_BAY_HP_FLOOR, bay.player.hp);
  bay.player.dead = false;
}

/**
 * Advances the Outpost-04 calibration bay simulation in deterministic `1/60 s` fixed steps.
 * Clears `bay.events` at the start of the call.
 */
export function stepHubCalibrationBay(
  bay: HubCalibrationBay,
  input: CalibrationStepInput = {},
  dt = CALIBRATION_FIXED_STEP_S,
): void {
  if (!Number.isFinite(dt) || dt <= 0) {
    bay.events.length = 0;
    return;
  }

  const steps = dt <= CALIBRATION_FIXED_STEP_S + 1e-6 ? 1 : Math.round(dt / CALIBRATION_FIXED_STEP_S);
  for (let i = 0; i < steps; i++) {
    const stepInput: CalibrationStepInput =
      i === 0
        ? input
        : {
            x: input.x,
            z: input.z,
          };
    stepSingleCalibrationTick(bay, stepInput);
  }
}

/**
 * Synchronizes a calibration bay step against an active Koota `Sim` world (e.g. Outpost-04 hub),
 * applying safe non-lethal HP clamping and instant skill/energy restoration without mutating `step.ts`.
 */
export function syncHubCalibrationBayWithSim(
  bay: HubCalibrationBay,
  sim: Sim,
  actions: Actions,
): HubCalibrationBaySnapshot {
  const pe = sim.world.queryFirst(Player, Position, Health);
  const runTrait = sim.world.get(Run);
  if (!pe || (runTrait && runTrait.scene !== 'hub')) {
    return snapshotHubCalibrationBay(bay);
  }

  const pos = pe.get(Position);
  const hp = pe.get(Health);
  const pl = pe.get(Player);
  if (!pos || !hp || !pl) {
    return snapshotHubCalibrationBay(bay);
  }

  const dodged = actions.dodge || sim.events.some((ev) => ev.type === 'dodge');
  const usedStim =
    sim.events.some((ev) => ev.type === 'stim') || actions.commands.some((cmd) => cmd.type === 'useStim');

  stepHubCalibrationBay(bay, {
    x: pos.x,
    z: pos.z,
    hp: Math.max(CALIBRATION_BAY_HP_FLOOR, hp.hp),
    hpMax: Math.max(CALIBRATION_BAY_HP_FLOOR, hp.max),
    energy: pl.energy,
    energyMax: pl.energyMax,
    dodgeCooldown: pl.dodgeCooldown,
    dodge: dodged,
    useStim: usedStim,
    applyStimHeal: false,
    interact: actions.interact,
  });

  // Sync non-lethal HP floor and energy/cooldown resets back onto the Koota player entity.
  pe.set(Health, {
    hp: Math.min(hp.max, Math.max(CALIBRATION_BAY_HP_FLOOR, bay.player.hp)),
    max: hp.max,
  });
  pe.set(Player, {
    ...pl,
    energy: Math.min(pl.energyMax, bay.player.energy),
    dodgeCooldown: bay.resetPad.playerOnPad ? 0 : pl.dodgeCooldown,
  });

  // Ensure Inventory stim count is never corrupted and Run flow never flips to dead in the bay.
  const inv = sim.world.get(Inventory);
  if (inv && inv.stims < 0) inv.stims = 0;
  if (runTrait && runTrait.flow === 'dead') {
    sim.world.set(Run, { ...runTrait, flow: 'playing' });
  }

  return snapshotHubCalibrationBay(bay);
}

/**
 * Returns a deeply frozen, timestamp-free snapshot of the calibration bay state
 * for HUD, TSL pad glow, and deterministic tests.
 */
export function snapshotHubCalibrationBay(bay: HubCalibrationBay): HubCalibrationBaySnapshot {
  const burn = bay.ailments.burn;
  const poison = bay.ailments.poison;
  const shock = bay.ailments.shock;

  let activeGlowHex: number | null = null;
  let activeGlowIntensity = 0;
  for (const kind of AILMENT_KINDS) {
    const a = bay.ailments[kind];
    if (a.glowIntensity > activeGlowIntensity) {
      activeGlowIntensity = a.glowIntensity;
      activeGlowHex = a.glowColorHex;
    }
  }

  return Object.freeze({
    tick: bay.tick,
    elapsedS: bay.tick * CALIBRATION_FIXED_STEP_S,
    player: Object.freeze({ ...bay.player }),
    pads: Object.freeze({
      thermal_coil: Object.freeze({ ...bay.pads.thermal_coil }),
      coolant_leak: Object.freeze({ ...bay.pads.coolant_leak }),
      arc_plate: Object.freeze({ ...bay.pads.arc_plate }),
    }),
    critSwitch: Object.freeze({ ...bay.critSwitch }),
    resetPad: Object.freeze({ ...bay.resetPad }),
    ailments: Object.freeze({
      burn: Object.freeze({ ...burn }),
      poison: Object.freeze({ ...poison }),
      shock: Object.freeze({ ...shock }),
    }),
    passives: Object.freeze({
      unlocked: Object.freeze({ ...bay.passives.unlocked }),
      capacitorShield: bay.passives.capacitorShield,
      capacitorShieldMax: bay.passives.capacitorShieldMax,
      capacitorShieldSteps: bay.passives.capacitorShieldSteps,
      carapaceStacks: bay.passives.carapaceStacks,
      carapaceSteps: bay.passives.carapaceSteps,
      carapaceDrPct: bay.passives.carapaceDrPct,
      evadePhaseSteps: bay.passives.evadePhaseSteps,
      evadeDeflectReady: bay.passives.evadeDeflectReady,
      siphonCharges: bay.passives.siphonCharges,
      cooldowns: Object.freeze({ ...bay.passives.cooldowns }),
      lastProcTick: bay.passives.lastProcTick,
    }),
    skills: Object.freeze([
      Object.freeze({ ...bay.skills[0] }),
      Object.freeze({ ...bay.skills[1] }),
      Object.freeze({ ...bay.skills[2] }),
      Object.freeze({ ...bay.skills[3] }),
    ] as const),
    indicators: Object.freeze({
      activeGlowHex,
      activeGlowIntensity,
      electricArcActive: shock.active || bay.pads.arc_plate.playerOnPad,
      poisonAuraActive: poison.active || bay.pads.coolant_leak.playerOnPad,
      burnFlameActive: burn.active || bay.pads.thermal_coil.playerOnPad,
    }),
    events: Object.freeze(bay.events.map((ev) => Object.freeze({ ...ev }))),
  });
}
