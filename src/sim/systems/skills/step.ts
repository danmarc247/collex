import type { SkillId } from '../../core';
import { Player } from '../../world/traits';
import { must, run, type SimInternal } from '../internal';
import { cancelSkillOnDodge, castSkillSlot, scaledCooldownSteps } from './cast';
import { SKILL_DEFS } from './definitions.data';
import { executeSkillActiveStep } from './delivery';
import { isForeignChassisSlot } from './eligibility';
import { clearLasting, lastingStep } from './lasting';
import { cancelActiveSkill, isValidSlotIndex, SLOT_COUNT, syncCooldownRecord } from './loadout';
import { skillNow } from './skillChange';
import type { SkillActions, SkillEvent, SkillLoadoutState, SkillSlotIndex, SkillSlotState } from './types';

const BUFFER = 8;
function queueable(sim: SimInternal, l: SkillLoadoutState, slot: SkillSlotIndex, energy: number) {
  const s = l.slots[slot];
  if (!s.skillId || skillNow(sim, s.skillId).energyCost > energy || isForeignChassisSlot(sim, s))
    return false;
  if (s.charges === 0 && (s.rechargeSteps <= 0 || s.rechargeSteps > BUFFER)) return false;
  if (l.activeSlot === -1) return s.charges === 0;
  if (!isValidSlotIndex(l.activeSlot)) return false;
  const active = l.slots[l.activeSlot];
  return (
    active.phase === 'recovery' &&
    active.skillId &&
    SKILL_DEFS[active.skillId].recoverySteps - active.phaseSteps <= BUFFER
  );
}

function tickSlotCooldown(
  sim: SimInternal,
  slotIndex: SkillSlotIndex,
  s: SkillSlotState,
  out: SkillEvent[],
): void {
  if (!s.skillId) return;
  const def = skillNow(sim, s.skillId);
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

function tickUnboundCooldowns(sim: SimInternal, loadout: SkillLoadoutState): void {
  const cooldowns = loadout.cooldowns;
  if (!cooldowns) return;
  const slots = loadout.slots;
  const b0 = slots[0].skillId;
  const b1 = slots[1].skillId;
  const b2 = slots[2].skillId;
  const b3 = slots[3].skillId;
  for (const key in cooldowns) {
    const id = key as SkillId;
    if (id === b0 || id === b1 || id === b2 || id === b3) continue;
    const rec = cooldowns[id];
    if (!rec) continue;
    const def = skillNow(sim, id);
    if (rec.charges >= rec.maxCharges) {
      delete cooldowns[id];
      continue;
    }
    if (rec.rechargeSteps > 0) rec.rechargeSteps -= 1;
    if (rec.rechargeSteps <= 0) {
      rec.charges = Math.min(rec.maxCharges, rec.charges + 1);
      rec.cooldownSteps = 0;
      rec.rechargeSteps = rec.charges < rec.maxCharges ? scaledCooldownSteps(sim, def.cooldownSteps) : 0;
      if (rec.charges >= rec.maxCharges) delete cooldowns[id];
    } else {
      rec.cooldownSteps = rec.charges === 0 ? rec.rechargeSteps : 0;
    }
  }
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
  const def = skillNow(sim, s.skillId);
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

  // 1. Tick cooldowns and charge recharges on all bound and unbound skills before accepting new casts.
  for (let i = 0; i < SLOT_COUNT; i++) {
    const s = loadout.slots[i as SkillSlotIndex];
    if (!s.skillId) continue;
    if (s.charges < s.maxCharges || s.cooldownSteps !== 0 || s.rechargeSteps !== 0) {
      tickSlotCooldown(sim, i as SkillSlotIndex, s, events);
      syncCooldownRecord(loadout, s);
    } else if (loadout.cooldowns && s.skillId in loadout.cooldowns) {
      delete loadout.cooldowns[s.skillId];
    }
  }
  tickUnboundCooldowns(sim, loadout);

  // 2. Dodge-cancel active skill only when the player actually entered dodge state.
  if (isValidSlotIndex(loadout.activeSlot) && P.state === 'dodge') {
    cancelSkillOnDodge(loadout);
  }

  // 3. Advance what earlier casts left behind, then the active skill phase.
  lastingStep(sim, events);
  advanceActiveSlot(sim, loadout, events);

  // Explicit presses have priority. Never bank resources or auto-cast through an interruption.
  if (r.flow !== 'playing' || P.state === 'dodge' || P.state === 'hit') {
    loadout.pending = undefined;
    return events;
  }
  if (actions.skill1 || actions.skill2 || actions.skill3 || actions.skill4) {
    loadout.pending = undefined;
    for (let i = 0; i < SLOT_COUNT; i++) {
      const want =
        i === 0 ? actions.skill1 : i === 1 ? actions.skill2 : i === 2 ? actions.skill3 : actions.skill4;
      if (!want) continue;
      const slot = i as SkillSlotIndex;
      const cast = castSkillSlot(sim, loadout, slot, actions);
      if (cast) {
        loadout.pending = undefined;
        events.push(cast);
        break;
      }
      const id = loadout.slots[slot].skillId;
      if (!loadout.pending && id && queueable(sim, loadout, slot, P.energy)) {
        loadout.pending = { slot, id, left: BUFFER, aimX: actions.aimX, aimZ: actions.aimZ };
      }
    }
  } else if (P.state === 'attack') {
    // An automatic follow-up must never interrupt a weapon swing. A fresh press still can.
    loadout.pending = undefined;
  } else if (loadout.pending) {
    const q = loadout.pending;
    const s = loadout.slots[q.slot];
    if (s.skillId !== q.id || P.energy < skillNow(sim, q.id).energyCost) loadout.pending = undefined;
    else if (loadout.activeSlot === -1 && s.charges > 0) {
      loadout.pending = undefined;
      const cast = castSkillSlot(sim, loadout, q.slot, q);
      if (cast) events.push(cast);
    } else if (--q.left === 0) loadout.pending = undefined;
  }
  return events;
}
