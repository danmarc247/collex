import type { Entity } from 'koota';
import type { StatKey } from '../items';
import { round1, round4 } from '../math/rounding';
import { Paint, type PaintId } from '../world/events';
import type { Sim } from '../world/sim';
import { Health, Player, Position } from '../world/traits';
import type { DamageSource } from './damageCause';
import { describeEnemy, recordDamage } from './damageHistory';
import { clamp, emit, run, type SimInternal } from './internal';
import { paintAt } from './paint';
import { playerDies } from './playerDeath';
import { interceptTrainingDeath } from './provingBay/playerSafety';
import {
  getPassiveSkillsState,
  PASSIVE_DEFS,
  thermalGroundingBuildupMult,
  thermalGroundingDotMult,
} from './survivalPassives';

/** Player status ailment identifiers. Designed for zero-rewrite extension. */
export type AilmentId = 'burn' | 'poison' | 'shock';

export const AILMENT_IDS: readonly AilmentId[] = ['burn', 'poison', 'shock'] as const;

export type ResistStatKey = Extract<StatKey, 'resistBurnPct' | 'resistPoisonPct' | 'resistShockPct'>;

export interface AilmentDef {
  readonly id: AilmentId;
  readonly threshold: number;
  readonly decayPerStep: number;
  readonly decayDelaySteps: number;
  readonly durationSteps: number;
  readonly maxStacks: number;
  readonly tickIntervalSteps: number;
  readonly dotPerStack: number;
  readonly immunitySteps: number;
  readonly incomingDamageMultPerStack: number;
  readonly incomingDamageMultCap: number;
  readonly healMult: number;
  readonly energyDrainPerTick: number;
  readonly resistStat: ResistStatKey;
}

export interface AilmentSlot {
  buildup: number;
  active: boolean;
  stacks: number;
  remainingSteps: number;
  tickTimer: number;
  immunitySteps: number;
  sinceBuildupSteps: number;
}

export type AilmentState = Record<AilmentId, AilmentSlot>;

export interface AilmentSnapshotEntry {
  active: boolean;
  buildup: number;
  threshold: number;
  stacks: number;
  remainingSteps: number;
  immunitySteps: number;
}

export type AilmentsSnapshot = Record<AilmentId, AilmentSnapshotEntry>;

export interface AilmentPaintModifiers {
  shockBuildupMult: number;
  burnDecayMult: number;
}

export type AilmentSimEvent =
  | { type: 'ailmentBuildup'; ailment: AilmentId; buildup: number; threshold: number; source?: string }
  | { type: 'ailmentApply'; ailment: AilmentId; stacks: number; durationSteps: number }
  | { type: 'ailmentTick'; ailment: AilmentId; stacks: number; damage: number; energyDrain: number }
  | { type: 'ailmentExpire'; ailment: AilmentId; immunitySteps: number }
  | { type: 'ailmentCleanse'; ailment: AilmentId; reason: string; immunitySteps: number };

export const AILMENT_PAINT_SYNERGY = {
  cyanShockBuildupMult: 1.35,
  cyanBurnDecayMult: 2,
} as const;

export const AILMENT_RESIST_BOUNDS = {
  minMult: 0.1,
  maxMult: 1.5,
} as const;

export const AILMENT_DEFS: Record<AilmentId, AilmentDef> = {
  burn: {
    id: 'burn',
    threshold: 100,
    decayPerStep: 0.25,
    decayDelaySteps: 90,
    durationSteps: 240,
    maxStacks: 3,
    tickIntervalSteps: 30,
    dotPerStack: 2.5,
    immunitySteps: 180,
    incomingDamageMultPerStack: 0,
    incomingDamageMultCap: 1,
    healMult: 1,
    energyDrainPerTick: 0,
    resistStat: 'resistBurnPct',
  },
  poison: {
    id: 'poison',
    threshold: 100,
    decayPerStep: 0.25,
    decayDelaySteps: 90,
    durationSteps: 300,
    maxStacks: 3,
    tickIntervalSteps: 30,
    dotPerStack: 1.5,
    immunitySteps: 180,
    incomingDamageMultPerStack: 0,
    incomingDamageMultCap: 1,
    healMult: 0.6,
    energyDrainPerTick: 0,
    resistStat: 'resistPoisonPct',
  },
  shock: {
    id: 'shock',
    threshold: 100,
    decayPerStep: 0.25,
    decayDelaySteps: 90,
    durationSteps: 240,
    maxStacks: 3,
    tickIntervalSteps: 40,
    dotPerStack: 0,
    immunitySteps: 180,
    incomingDamageMultPerStack: 0.2,
    incomingDamageMultCap: 1.6,
    healMult: 1,
    energyDrainPerTick: 4,
    resistStat: 'resistShockPct',
  },
};

/** Who caused each running ailment, for the death recap. */
const causedBy = new WeakMap<object, Partial<Record<AilmentId, DamageSource>>>();
const worldAilments = new WeakMap<object, AilmentState>();

function emptySlot(): AilmentSlot {
  return {
    buildup: 0,
    active: false,
    stacks: 0,
    remainingSteps: 0,
    tickTimer: 0,
    immunitySteps: 0,
    sinceBuildupSteps: 0,
  };
}

/** Creates a fresh, cleared AilmentState for all registered ailments. */
export function createAilmentState(): AilmentState {
  return { burn: emptySlot(), poison: emptySlot(), shock: emptySlot() };
}

/** Returns the simulation's player AilmentState, initializing it on first access. */
export function getAilmentState(sim: Sim): AilmentState {
  let state = worldAilments.get(sim.world);
  if (!state) {
    state = createAilmentState();
    worldAilments.set(sim.world, state);
  }
  return state;
}

/** Clears all ailment buildups, active timers, stacks, and immunities on the simulation. */
export function resetAilmentState(sim: Sim): AilmentState {
  const state = getAilmentState(sim);
  for (const id of AILMENT_IDS) Object.assign(state[id], emptySlot());
  return state;
}

function isAilmentState(value: Sim | AilmentState): value is AilmentState {
  return 'burn' in value && 'poison' in value && 'shock' in value;
}

function resolveState(simOrState: Sim | AilmentState): AilmentState {
  return isAilmentState(simOrState) ? simOrState : getAilmentState(simOrState);
}

function emitAilment(sim: Sim, ev: AilmentSimEvent): void {
  emit(sim, ev as unknown as Parameters<typeof emit>[1]);
}

function getResistPct(sim: SimInternal, key: ResistStatKey): number {
  const v = sim.p.stats[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

const CYAN_PAINT_MODS: AilmentPaintModifiers = Object.freeze({
  shockBuildupMult: AILMENT_PAINT_SYNERGY.cyanShockBuildupMult,
  burnDecayMult: AILMENT_PAINT_SYNERGY.cyanBurnDecayMult,
});
const DEFAULT_PAINT_MODS: AilmentPaintModifiers = Object.freeze({ shockBuildupMult: 1, burnDecayMult: 1 });

/** Returns the deterministic floor-paint multipliers for a given paint cell id. */
export function ailmentPaintModifiers(paint: PaintId | number): AilmentPaintModifiers {
  return paint === Paint.CYAN ? CYAN_PAINT_MODS : DEFAULT_PAINT_MODS;
}

/** Reads the player's current floor cell and returns its ailment paint modifiers. */
export function playerAilmentPaintModifiers(sim: Sim): AilmentPaintModifiers {
  const s = sim as SimInternal;
  const pos = s.player?.get(Position);
  return ailmentPaintModifiers(pos ? paintAt(s, pos.x, pos.z) : Paint.NONE);
}

/**
 * Applies raw ailment buildup to the player, scaled by resistance and floor paint synergies.
 * Ignores buildup while immunitySteps > 0. Returns true if the ailment activated or stacked.
 * `by`: the enemy or hazard behind it; without it the recap names `source`.
 */
export function applyAilmentBuildup(
  sim: Sim,
  ailment: AilmentId,
  rawAmount: number,
  source?: string,
  by?: Entity | DamageSource,
): boolean {
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) return false;
  const s = sim as SimInternal;
  const pe = s.player;
  if (!pe) return false;
  const P = pe.get(Player);
  const h = pe.get(Health);
  if (!P || !h || P.state === 'dead' || h.hp <= 0) return false;

  const def = AILMENT_DEFS[ailment];
  const slot = getAilmentState(sim)[ailment];
  if (slot.immunitySteps > 0) return false;

  const resistPct = getResistPct(s, def.resistStat);
  const resistMult = clamp(1 - resistPct / 100, AILMENT_RESIST_BOUNDS.minMult, AILMENT_RESIST_BOUNDS.maxMult);
  const paintMods = playerAilmentPaintModifiers(sim);
  const paintMult = ailment === 'shock' ? paintMods.shockBuildupMult : 1;
  const groundingMult = thermalGroundingBuildupMult(getPassiveSkillsState(sim));
  const scaled = rawAmount * resistMult * paintMult * groundingMult;
  if (scaled <= 0) return false;

  slot.buildup += scaled;
  slot.sinceBuildupSteps = 0;
  emitAilment(sim, {
    type: 'ailmentBuildup',
    ailment,
    buildup: round4(slot.buildup),
    threshold: def.threshold,
    ...(source !== undefined ? { source } : {}),
  });

  if (slot.buildup < def.threshold) return false;

  const cause = typeof by === 'number' ? describeEnemy(s, by) : (by ?? (source ? { id: source } : undefined));
  causedBy.set(s.world, { ...causedBy.get(s.world), [ailment]: cause });

  const wasActive = slot.active;
  slot.active = true;
  slot.stacks = Math.min(def.maxStacks, slot.stacks + 1);
  slot.remainingSteps = def.durationSteps;
  if (!wasActive) slot.tickTimer = def.tickIntervalSteps;
  slot.buildup = 0;

  emitAilment(sim, {
    type: 'ailmentApply',
    ailment,
    stacks: slot.stacks,
    durationSteps: slot.remainingSteps,
  });
  return true;
}

/**
 * Advances all player ailment timers by one fixed step (1/60 s): immunity countdown,
 * partial buildup decay, active DoT/drain ticks, cyan-paint burn decay, and expiry.
 */
export function ailmentStep(sim: Sim): void {
  const s = sim as SimInternal;
  const pe = s.player;
  if (!pe || run(s.world).flow === 'dead') return;
  const P = pe.get(Player);
  const h = pe.get(Health);
  if (!P || !h || P.state === 'dead' || h.hp <= 0) return;

  const state = getAilmentState(sim);
  const paintMods =
    state.burn.active || state.burn.buildup > 0 ? playerAilmentPaintModifiers(sim) : DEFAULT_PAINT_MODS;
  let trainingDeathIntercepted = false;

  for (const id of AILMENT_IDS) {
    const def = AILMENT_DEFS[id];
    const slot = state[id];

    if (slot.immunitySteps > 0) slot.immunitySteps--;

    if (slot.buildup > 0) {
      slot.sinceBuildupSteps++;
      if (slot.sinceBuildupSteps > def.decayDelaySteps) {
        const decayMult = id === 'burn' ? paintMods.burnDecayMult : 1;
        slot.buildup = Math.max(0, slot.buildup - def.decayPerStep * decayMult);
        if (slot.buildup === 0) slot.sinceBuildupSteps = 0;
      }
    } else slot.sinceBuildupSteps = 0;

    if (!slot.active) continue;

    const burnDecayMult = id === 'burn' ? paintMods.burnDecayMult : 1;
    slot.remainingSteps = Math.max(0, slot.remainingSteps - burnDecayMult);
    slot.tickTimer--;

    if (slot.tickTimer <= 0) {
      slot.tickTimer = def.tickIntervalSteps;
      const passiveState = getPassiveSkillsState(s);
      const groundingDotMult = thermalGroundingDotMult(passiveState);
      const damage = def.dotPerStack * slot.stacks * groundingDotMult;
      const energyDrain = def.energyDrainPerTick * slot.stacks;

      if (damage > 0) {
        let remaining = damage;
        let absorbedByShield = 0;
        // Absorb status DoTs through active Capacitor Shield (Emergency Capacitor / Kinetic Siphon),
        // leaving passive cover/stillness Over-Shield out so standing still cannot nullify overheat burn.
        if (passiveState.capacitorShield > 0 && remaining > 0) {
          const capAbsorb = Math.min(passiveState.capacitorShield, remaining);
          passiveState.capacitorShield = Math.max(0, round4(passiveState.capacitorShield - capAbsorb));
          remaining = Math.max(0, round4(remaining - capAbsorb));
          absorbedByShield = round4(absorbedByShield + capAbsorb);
        }

        let nextHp = Math.max(s.god || trainingDeathIntercepted ? 1 : 0, h.hp - remaining);
        const capDef = PASSIVE_DEFS.emergency_capacitor;
        if (
          nextHp <= 0 &&
          !s.god &&
          passiveState.unlocked.emergency_capacitor &&
          passiveState.cooldowns.emergency_capacitor === 0
        ) {
          const maxHp = Math.max(1, h.max);
          nextHp = Math.max(1, round1(maxHp * capDef.hpFloorPct));
          const shieldAmount = Math.max(capDef.minShieldAmount, Math.round(maxHp * capDef.shieldMaxPct));
          passiveState.capacitorShield = Math.max(passiveState.capacitorShield, shieldAmount);
          passiveState.capacitorShieldMax = Math.max(passiveState.capacitorShieldMax, shieldAmount);
          passiveState.capacitorShieldSteps = capDef.shieldDurationSteps;
          passiveState.cooldowns.emergency_capacitor = capDef.cooldownSteps;
          emit(s, {
            type: 'passiveProc',
            passiveId: 'emergency_capacitor',
            phase: 'cheatDeath',
            value: nextHp,
            cooldownSteps: passiveState.cooldowns.emergency_capacitor,
          });
        }

        if (nextHp <= 0 && interceptTrainingDeath(s)) {
          trainingDeathIntercepted = true;
          const restored = pe.get(Health);
          if (restored) {
            h.hp = restored.hp;
            h.max = restored.max;
          }
        } else {
          const hpLost = Math.max(0, h.hp - nextHp);
          h.hp = nextHp;
          pe.set(Health, { hp: nextHp, max: h.max });
          const by = causedBy.get(s.world)?.[id];
          recordDamage(
            s,
            { kind: 'ailment', source: { id }, ...(by ? { by } : {}) },
            remaining,
            nextHp <= 0,
            absorbedByShield,
            hpLost,
          );
        }
      }
      if (energyDrain > 0) {
        P.energy = Math.max(0, P.energy - energyDrain);
        pe.set(Player, P);
      }

      emitAilment(sim, { type: 'ailmentTick', ailment: id, stacks: slot.stacks, damage, energyDrain });

      if (h.hp <= 0) {
        playerDies(s);
        return;
      }
    }

    if (slot.remainingSteps <= 0) {
      slot.active = false;
      slot.stacks = 0;
      slot.remainingSteps = 0;
      slot.tickTimer = 0;
      slot.immunitySteps = def.immunitySteps;
      emitAilment(sim, { type: 'ailmentExpire', ailment: id, immunitySteps: slot.immunitySteps });
    }
  }
}

/**
 * Cleanses an active ailment and emits an `ailmentCleanse` event.
 * Stim cleanses grant post-cleanse immunity equal to `AILMENT_DEFS[ailment].immunitySteps`.
 */
export function cleanseAilment(sim: Sim, ailment: AilmentId, reason: string): boolean {
  const def = AILMENT_DEFS[ailment];
  const slot = getAilmentState(sim)[ailment];
  if (!slot.active) return false;

  slot.active = false;
  slot.stacks = 0;
  slot.remainingSteps = 0;
  slot.tickTimer = 0;
  slot.buildup = 0;
  slot.sinceBuildupSteps = 0;
  if (reason === 'stim') slot.immunitySteps = def.immunitySteps;

  emitAilment(sim, { type: 'ailmentCleanse', ailment, reason, immunitySteps: slot.immunitySteps });
  return true;
}

/**
 * Dodge-roll burn counterplay: sheds 1 stack when stacked above 1, or sheds 50% of
 * burn's base duration when at 1 stack, extinguishing with `ailmentCleanse` at 0.
 */
export function shedBurnOnDodge(sim: Sim): boolean {
  const slot = getAilmentState(sim).burn;
  if (!slot.active) return false;

  if (slot.stacks > 1) {
    slot.stacks -= 1;
    return true;
  }

  const halfDuration = Math.ceil(AILMENT_DEFS.burn.durationSteps * 0.5);
  slot.remainingSteps -= halfDuration;
  if (slot.remainingSteps <= 0) {
    return cleanseAilment(sim, 'burn', 'dodge');
  }
  return true;
}

/** Incoming hit damage multiplier from active ailments (e.g. shock +20% per stack, cap +60%). */
export function ailmentIncomingDamageMult(simOrState: Sim | AilmentState): number {
  const state = resolveState(simOrState);
  let bonus = 0;
  for (const id of AILMENT_IDS) {
    const slot = state[id];
    if (!slot.active || slot.stacks <= 0) continue;
    const def = AILMENT_DEFS[id];
    if (def.incomingDamageMultPerStack <= 0) continue;
    const capBonus = Math.max(0, def.incomingDamageMultCap - 1);
    bonus += Math.min(capBonus, slot.stacks * def.incomingDamageMultPerStack);
  }
  return 1 + bonus;
}

/** Healing and leech efficiency multiplier from active ailments (e.g. poison -40%). */
export function ailmentHealMult(simOrState: Sim | AilmentState): number {
  const state = resolveState(simOrState);
  let mult = 1;
  for (const id of AILMENT_IDS) {
    const slot = state[id];
    if (!slot.active || slot.stacks <= 0) continue;
    mult *= AILMENT_DEFS[id].healMult;
  }
  return clamp(mult, 0, 1);
}

function summarizeSlot(slot: AilmentSlot, def: AilmentDef): AilmentSnapshotEntry {
  return {
    active: slot.active,
    buildup: round4(slot.buildup),
    threshold: def.threshold,
    stacks: slot.stacks,
    remainingSteps: slot.remainingSteps,
    immunitySteps: slot.immunitySteps,
  };
}

/** Plain-JSON snapshot of all ailment slots for `snapshot().player.ailments`. */
export function summarizeAilments(simOrState: Sim | AilmentState): AilmentsSnapshot {
  const state = resolveState(simOrState);
  return {
    burn: summarizeSlot(state.burn, AILMENT_DEFS.burn),
    poison: summarizeSlot(state.poison, AILMENT_DEFS.poison),
    shock: summarizeSlot(state.shock, AILMENT_DEFS.shock),
  };
}
