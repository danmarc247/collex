import { skillCooldownSteps } from '../../sheetNumbers';
import { Facing, Player, Position } from '../../traits';
import { must, run, type SimInternal } from '../internal';
import { SKILL_DEFS } from './definitions.data';
import { isForeignChassisSlot } from './eligibility';
import { isValidSlotIndex } from './loadout';
import type { SkillEvent, SkillLoadoutState, SkillSlotIndex } from './types';

export function scaledCooldownSteps(sim: SimInternal, baseSteps: number): number {
  return skillCooldownSteps(sim.p.stats, baseSteps);
}

/** Returns true if no skill is active or the currently active skill permits dodge-canceling. */
export function canDodgeCancelSkill(loadout: SkillLoadoutState): boolean {
  if (!isValidSlotIndex(loadout.activeSlot)) return true;
  const s = loadout.slots[loadout.activeSlot];
  if (!s.skillId || s.phase === 'idle') return true;
  return SKILL_DEFS[s.skillId].dodgeCancelable;
}

/**
 * Cancels the active skill when the player dodges, if that skill is dodge-cancelable.
 * Returns true if an active skill was canceled.
 */
export function cancelSkillOnDodge(loadout: SkillLoadoutState): boolean {
  if (!isValidSlotIndex(loadout.activeSlot)) return false;
  const s = loadout.slots[loadout.activeSlot];
  if (!s.skillId || s.phase === 'idle') return false;
  const def = SKILL_DEFS[s.skillId];
  if (!def.dodgeCancelable) return false;
  s.phase = 'idle';
  s.phaseSteps = 0;
  s.channeling = false;
  loadout.activeSlot = -1;
  loadout.hitEntities = [];
  return true;
}

/** Attempts to cast the skill in `slot` (0..3). Returns the emitted `skillCast` event or null if blocked. */
export function castSkillSlot(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  aim?: { aimX?: number; aimZ?: number },
): SkillEvent | null {
  if (!isValidSlotIndex(slot)) return null;
  const pe = sim.player;
  if (!pe) return null;
  const r = run(sim.world);
  const P = must(pe.get(Player));
  if (r.flow !== 'playing' || P.state === 'dead' || P.state === 'dodge' || P.state === 'hit') {
    return null;
  }
  if (loadout.activeSlot !== -1) return null;

  const s = loadout.slots[slot];
  if (!s.skillId || isForeignChassisSlot(sim, s)) return null;
  const def = SKILL_DEFS[s.skillId];
  if (s.charges < 1 || P.energy < def.energyCost) return null;

  const pos = must(pe.get(Position));
  const fac = must(pe.get(Facing));
  const ax = (aim?.aimX ?? pos.x) - pos.x;
  const az = (aim?.aimZ ?? pos.z) - pos.z;
  const angle = Math.hypot(ax, az) > 1e-4 ? Math.atan2(ax, az) : fac.angle;

  P.energy -= def.energyCost;
  if (P.state === 'attack') {
    P.state = 'idle';
    P.stateSteps = 0;
    P.attackSteps = 0;
  }
  pe.set(Player, P);

  fac.angle = angle;
  pe.set(Facing, fac);

  s.charges -= 1;
  const cd = scaledCooldownSteps(sim, def.cooldownSteps);
  if (s.rechargeSteps <= 0) {
    s.rechargeSteps = cd;
  }
  s.cooldownSteps = s.charges === 0 ? s.rechargeSteps : 0;
  s.phase = 'windup';
  s.phaseSteps = 0;
  s.channeling = def.channeled;

  loadout.activeSlot = slot;
  loadout.castAngle = angle;
  loadout.hitEntities = [];

  return {
    type: 'skillCast',
    slot,
    skillId: s.skillId,
    x: pos.x,
    z: pos.z,
    angle,
    energySpent: def.energyCost,
    chargesLeft: s.charges,
  };
}
