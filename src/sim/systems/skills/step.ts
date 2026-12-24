import { Player } from '../../world/traits';
import { must, run, type SimInternal } from '../internal';
import { cancelSkillOnDodge, castSkillSlot, scaledCooldownSteps } from './cast';
import { SKILL_DEFS } from './definitions.data';
import { executeSkillActiveStep } from './delivery';
import { clearLasting, lastingStep } from './lasting';
import { cancelActiveSkill, isValidSlotIndex, SLOT_COUNT } from './loadout';
import type { SkillActions, SkillEvent, SkillLoadoutState, SkillSlotIndex, SkillSlotState } from './types';

function tickSlotCooldown(
  sim: SimInternal,
  slotIndex: SkillSlotIndex,
  s: SkillSlotState,
  out: SkillEvent[],
): void {
  if (!s.skillId) return;
  const def = SKILL_DEFS[s.skillId];
  if (s.charges >= s.maxCharges) {
    s.cooldownSteps = 0;
    s.rechargeSteps = 0;
    return;
  }
  if (s.rechargeSteps > 0) {
    s.rechargeSteps -= 1;
  }
  if (s.rechargeSteps <= 0) {
    const wasEmpty = s.charges === 0;
    s.charges = Math.min(s.maxCharges, s.charges + 1);
    s.cooldownSteps = 0;
    s.rechargeSteps = s.charges < s.maxCharges ? scaledCooldownSteps(sim, def.cooldownSteps) : 0;
    if (wasEmpty) {
      out.push({
        type: 'skillReady',
        slot: slotIndex,
        skillId: s.skillId,
        charges: s.charges,
        maxCharges: s.maxCharges,
      });
    }
    return;
  }
  s.cooldownSteps = s.charges === 0 ? s.rechargeSteps : 0;
}

function advanceActiveSlot(sim: SimInternal, loadout: SkillLoadoutState, out: SkillEvent[]): void {
  if (!isValidSlotIndex(loadout.activeSlot)) return;
  const slotIdx = loadout.activeSlot;
  const s = loadout.slots[slotIdx];
  if (!s.skillId || s.phase === 'idle') {
    loadout.activeSlot = -1;
    loadout.hitEntities = [];
    return;
  }
  const def = SKILL_DEFS[s.skillId];
  s.phaseSteps += 1;

  if (s.phase === 'windup') {
    if (s.phaseSteps < def.windupSteps) return;
    s.phase = 'active';
    s.phaseSteps = 0;
    executeSkillActiveStep(sim, loadout, slotIdx, s, def, out);
    return;
  }

  if (s.phase === 'active') {
    if (s.phaseSteps < def.activeSteps) {
      executeSkillActiveStep(sim, loadout, slotIdx, s, def, out);
      return;
    }
    s.channeling = false;
    if (def.recoverySteps > 0) {
      s.phase = 'recovery';
      s.phaseSteps = 0;
      return;
    }
    s.phase = 'idle';
    s.phaseSteps = 0;
    loadout.activeSlot = -1;
    loadout.hitEntities = [];
    return;
  }

  if (s.phase === 'recovery') {
    if (s.phaseSteps >= def.recoverySteps) {
      s.phase = 'idle';
      s.phaseSteps = 0;
      s.channeling = false;
      loadout.activeSlot = -1;
      loadout.hitEntities = [];
    }
  }
}

/**
 * Advances cooldowns, multi-charge recharge, active skill phases (`windup` -> `active` -> `recovery`),
 * dodge cancellations, and new `skill1`..`skill4` casts for one fixed `1/60 s` simulation step.
 */
export function skillsStep(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  actions: SkillActions,
): SkillEvent[] {
  const events: SkillEvent[] = [];
  const pe = sim.player;
  if (!pe) return events;

  const r = run(sim.world);
  const P = must(pe.get(Player));
  if (r.flow === 'dead' || P.state === 'dead') {
    cancelActiveSkill(loadout);
    clearLasting(sim);
    return events;
  }

  // 1. Tick cooldowns and charge recharges on all slots before accepting new casts.
  for (let i = 0; i < SLOT_COUNT; i++) {
    tickSlotCooldown(sim, i as SkillSlotIndex, loadout.slots[i as SkillSlotIndex], events);
  }

  // 2. Dodge-cancel active skill if requested (or if player already entered dodge state).
  if (isValidSlotIndex(loadout.activeSlot) && (actions.dodge || P.state === 'dodge')) {
    cancelSkillOnDodge(loadout);
  }

  // 3. Advance what earlier casts left behind, then the active skill phase.
  lastingStep(sim, events);
  advanceActiveSlot(sim, loadout, events);

  // 4. Process hotbar cast intents 1..4 in deterministic order.
  const pressed: readonly [
    boolean | undefined,
    boolean | undefined,
    boolean | undefined,
    boolean | undefined,
  ] = [actions.skill1, actions.skill2, actions.skill3, actions.skill4];
  for (let i = 0; i < SLOT_COUNT; i++) {
    if (!pressed[i]) continue;
    const castEv = castSkillSlot(sim, loadout, i as SkillSlotIndex, actions);
    if (castEv) {
      events.push(castEv);
      break;
    }
  }

  return events;
}
