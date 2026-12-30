import { DODGE } from '../tuning';
import { stepDodgeBuffer } from './heroLocomotion';
import type { SimInternal } from './internal';
import { SKILL_DEFS } from './skills/definitions.data';
import { getSkillLoadout, isValidSlotIndex } from './skills/loadout';

/**
 * What a press during a swing or a roll leads to. A dodge cancels the wind-up at once and is
 * remembered through the active part; an attack tap is remembered for `ATTACK_TAP_STEPS`.
 */

export const ATTACK_TAP_STEPS = 12;

interface AttackTap {
  level: unknown;
  held: boolean;
  aimX: number;
  aimZ: number;
  /** Steps for which the tap still counts, this one included. */
  left: number;
  /** Remaining recovery steps preserved after orb-walking backswing cancel. */
  cooldown: number;
}

const taps = new WeakMap<object, AttackTap>();

function tapOf(sim: SimInternal): AttackTap {
  let tap = taps.get(sim.world);
  if (!tap || tap.level !== sim.level) {
    // A press from before a level change does not swing on arrival.
    tap = { level: sim.level, aimX: 0, aimZ: 0, held: tap?.held ?? false, left: 0, cooldown: 0 };
    taps.set(sim.world, tap);
  }
  return tap;
}

/** Once per step, before anything reads `attackWanted`. `busy`: a swing or a roll is running. */
export function stepAttackTap(
  sim: SimInternal,
  actions: { attack: boolean; aimX: number; aimZ: number },
  busy: boolean,
): void {
  const tap = tapOf(sim);
  if (tap.cooldown > 0) tap.cooldown--;
  const { attack } = actions;
  if (attack && !tap.held && (busy || tap.cooldown > 0)) {
    tap.left = ATTACK_TAP_STEPS + 1;
    tap.aimX = actions.aimX;
    tap.aimZ = actions.aimZ;
  } else if (tap.left > 0) tap.left--;
  tap.held = attack;
}

export function setAttackCooldown(sim: SimInternal, steps: number): void {
  const tap = tapOf(sim);
  tap.cooldown = Math.max(tap.cooldown, Math.max(0, steps));
}

export function attackReady(sim: SimInternal): boolean {
  return tapOf(sim).cooldown <= 0;
}

export function attackWanted(sim: SimInternal, attack: boolean): boolean {
  return attack || tapOf(sim).left > 0;
}

export function takeAttackAim(sim: SimInternal, actions: { attack: boolean; aimX: number; aimZ: number }) {
  const tap = tapOf(sim);
  const target = actions.attack || !tap.left ? actions : tap;
  tap.left = 0;
  return target;
}

export function clearAttackTap(sim: SimInternal): void {
  tapOf(sim).left = 0;
}

interface DodgeState {
  readonly energy: number;
  readonly dodgeCooldown: number;
  readonly state: string;
  readonly stateSteps: number;
}

/**
 * Once per step: does a dodge start now? It cancels a wind-up at once; pressed in the active part it waits
 * for the first recovery step.
 */
export function dodgeStarts(sim: SimInternal, P: DodgeState, pressed: boolean, inRecovery: boolean): boolean {
  const loadout = getSkillLoadout(sim);
  if (isValidSlotIndex(loadout.activeSlot)) {
    const activeSkill = loadout.slots[loadout.activeSlot];
    if (
      activeSkill.skillId &&
      activeSkill.phase !== 'idle' &&
      SKILL_DEFS[activeSkill.skillId].dodgeCancelable === false
    ) {
      sim.p.dodgeBufferSteps = 0;
      return false;
    }
  }
  const { windup, active } = sim.p;
  const swinging = P.state === 'attack';
  const paid = P.energy >= DODGE.cost;
  const can = paid && P.dodgeCooldown === 0 && P.state !== 'dodge';
  const now = can && (!swinging || P.stateSteps < windup);
  const buf = stepDodgeBuffer(sim.p.dodgeBufferSteps, pressed && paid, now, can && inRecovery);
  // Outside the active part the wait is 0 or less, so the usual 8 steps stay.
  const wait = pressed && can && swinging && !buf.triggerDodge ? windup + active - P.stateSteps : 0;
  sim.p.dodgeBufferSteps = Math.max(buf.bufferSteps, wait);
  return buf.triggerDodge;
}
